"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Download, Loader2, Receipt } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { confirm } from "@/components/ui/confirm";
import { Field } from "@/components/settings/field";
import { apiBlob, del, get, post, put } from "@/lib/api";
import { load } from "@/lib/backend";
import { downloadFile } from "@/lib/download";
import { useApp } from "@/lib/store";
import { BILLING_CHANGED, subscribeCheckout, type PayProvider } from "@/lib/billing";
import { cn, formatCredits } from "@/lib/utils";
import { CardGridSkeleton, FormSkeleton, ListSkeleton, LoadError, Skeleton } from "@/components/ui/skeleton";

type PlanId = "starter" | "growth" | "business" | "enterprise";
interface Plan {
  id: PlanId;
  name: string;
  description: string;
  price: number | null;
  yearlyPrice: number | null;
  credits: number;
  limits: { members: number | null; workers: number | null; connections: number | null };
  featureLabels: string[];
}
export interface Subscription {
  plan: PlanId;
  interval: "month" | "year";
  status: "trialing" | "active" | "past_due" | "cancelled";
  provider: string;
  currentPeriodEnd: string;
  trialEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  pendingPlan: string | null;
  /** Paid one period at a time; renewed from this page. */
  prepaid?: boolean;
  /** A downgrade that starts when the paid period ends. */
  scheduledPlan?: PlanId | null;
  scheduledInterval?: "month" | "year" | null;
}
interface Quote { kind: "free" | "new" | "renew" | "upgrade" | "downgrade" | "same"; subtotal: number; credit: number; due: number; total: number; startsAt: string }
interface PlansResponse {
  plans: Plan[];
  subscription: Subscription;
  usage: { members: number; workers: number; connections: number };
  providers: { razorpay: boolean; stripe: boolean };
}
interface Invoice {
  id: string;
  number: string;
  kind: "subscription" | "credits";
  status: "paid" | "due" | "void";
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  description: string;
  issuedAt: string;
}
interface Profile {
  legalName: string;
  gstin: string;
  address: string;
  stateCode: string;
  country: string;
  email: string;
}

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const limit = (n: number | null, what: string) => (n === null ? `Unlimited ${what}` : `${n} ${what}`);

/** Live mode: plan catalogue, current subscription and usage against the plan's limits. */
export function LivePlans() {
  const [data, setData] = useState<PlansResponse | null>(null);
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const profile = useApp((s) => s.profile);
  const [via, setVia] = useState<PayProvider>("razorpay");
  const [loadError, setLoadError] = useState<string | null>(null);
  const reload = () =>
    get<PlansResponse>("/billing/plans").then(
      (d) => (setData(d), setLoadError(null)),
      (e: Error) => (data ? toast.error(e.message) : setLoadError(e.message)),
    );
  useEffect(() => {
    void reload();
    const onChange = () => void reload();
    window.addEventListener(BILLING_CHANGED, onChange);
    return () => window.removeEventListener(BILLING_CHANGED, onChange);
  }, []);
  if (!data)
    return loadError ? (
      <LoadError className="mt-6" message={loadError} onRetry={() => { setLoadError(null); void reload(); }} />
    ) : (
      <div className="mt-6">
        <Skeleton className="mb-3 h-4 w-32" />
        <CardGridSkeleton className="gap-3 sm:grid-cols-2 xl:grid-cols-4" count={4} />
      </div>
    );
  const { subscription: sub, usage } = data;
  const current = data.plans.find((p) => p.id === sub.plan) ?? data.plans[0];
  const both = data.providers.razorpay && data.providers.stripe;
  const chosen: PayProvider | undefined = both ? via : undefined;

  const choose = async (p: Plan, interval: "month" | "year" = yearly ? "year" : "month") => {
    if (p.id === "enterprise") {
      window.location.href = "mailto:sales@anvita.ai?subject=Medha%20Enterprise";
      return;
    }
    setBusy(p.id);
    try {
      // Show what happens before anything is charged: when it starts, the credit and the amount.
      const q = await get<Quote>(`/billing/quote?plan=${p.id}&interval=${interval}`);
      const per = interval === "year" ? "year" : "month";
      const pay = `${inr(q.total)} incl. GST`;
      const credit = q.credit ? ` ${inr(q.credit)} is taken off for the unused time on ${current.name}.` : "";
      const ask =
        q.kind === "free"
          ? { title: `Move to ${p.name}?`, description: sub.status === "active" && current.price ? `You keep ${current.name} until ${day(q.startsAt)}. Then limits above Starter (members, Workers, connections) stop new additions.` : "Limits above Starter (members, Workers, connections) stop new additions.", confirmLabel: `Switch to ${p.name}` }
          : q.kind === "downgrade"
            ? { title: `Switch to ${p.name} on ${day(q.startsAt)}?`, description: `You keep ${current.name} until ${day(q.startsAt)}. ${p.name} then costs ${inr(q.subtotal)} + GST per ${per}. Nothing is charged today, and you can undo this until then.`, confirmLabel: `Schedule ${p.name}` }
            : q.kind === "upgrade"
              ? { title: `Upgrade to ${p.name} now?`, description: `${p.name} starts today, for one ${per}. You pay ${pay} now.${credit}`, confirmLabel: `Pay ${inr(q.total)}` }
              : q.kind === "renew"
                ? { title: `Renew ${p.name}?`, description: `Adds another ${per} from ${day(q.startsAt)}. You pay ${pay} now.`, confirmLabel: `Pay ${inr(q.total)}` }
                : null;
      if (ask && !(await confirm(ask))) return;
      const r = await subscribeCheckout(p.id, interval, { name: profile.name, email: profile.email }, chosen);
      if (r === "redirected") return;
      if (r === "activated") toast.success(`You're on ${p.name}`);
      if (r === "scheduled") toast.success(p.price ? `${p.name} is scheduled — it starts when the current period ends` : `${p.name} starts when the current period ends`);
      if (r === "paid") toast.success(`Payment confirmed — you're on ${p.name}`);
      if (r === "pending") toast(`Payment received — ${p.name} activates automatically once the provider clears it`);
      await Promise.all([reload(), load.workspace()]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const meter = (label: string, used: number, max: number | null) => (
    <div>
      <div className="flex justify-between text-[12px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          {used} / {max ?? "∞"}
        </span>
      </div>
      <Progress value={max ? Math.min(100, (used / max) * 100) : 4} className="mt-1 h-1.5" tone={max && used >= max ? "warning" : "primary"} />
    </div>
  );

  return (
    <>
      <Card className="mt-6 p-5" data-testid="subscription">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12.5px] text-muted-foreground">Current plan</p>
            <p className="mt-1 flex items-center gap-2 text-lg font-semibold">
              {current.name}
              {sub.status === "trialing" && <Badge variant="primary">Trial</Badge>}
              {sub.status === "past_due" && <Badge variant="danger">Payment due</Badge>}
              {sub.cancelAtPeriodEnd && <Badge variant="warning">Ends {day(sub.currentPeriodEnd)}</Badge>}
              {sub.scheduledPlan && <Badge variant="warning">{data.plans.find((x) => x.id === sub.scheduledPlan)?.name ?? sub.scheduledPlan} from {day(sub.currentPeriodEnd)}</Badge>}
            </p>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {sub.status === "trialing"
                ? `Trial ends ${day(sub.trialEndsAt ?? sub.currentPeriodEnd)} — then Starter unless you choose a plan. Unused trial credits don't carry over; bought credits do.`
                : sub.cancelAtPeriodEnd
                  ? `Moves to ${sub.pendingPlan ?? "Starter"} on ${day(sub.currentPeriodEnd)}`
                  : sub.scheduledPlan
                    ? `Switches to ${data.plans.find((x) => x.id === sub.scheduledPlan)?.name ?? sub.scheduledPlan} (${sub.scheduledInterval === "year" ? "yearly" : "monthly"}) on ${day(sub.currentPeriodEnd)} — you keep ${current.name} until then`
                  : current.price
                    ? sub.prepaid
                      ? sub.status === "past_due"
                        ? `Ended ${day(sub.currentPeriodEnd)} — renew within 7 days to keep ${current.name}`
                        : `${inr(sub.interval === "year" ? current.yearlyPrice ?? 0 : current.price)} + GST per ${sub.interval} · paid until ${day(sub.currentPeriodEnd)} · renew any time to add another ${sub.interval}`
                      : `${inr(sub.interval === "year" ? current.yearlyPrice ?? 0 : current.price)} + GST per ${sub.interval} · renews ${day(sub.currentPeriodEnd)}${sub.provider === "manual" ? " (invoiced)" : ""}`
                    : `Free · ${formatCredits(current.credits)} credits every month`}
            </p>
          </div>
          <div className="flex gap-2">
            {sub.scheduledPlan && (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await del("/billing/scheduled-change");
                    toast.success(`You're staying on ${current.name}`);
                    await reload();
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                Keep {current.name}
              </Button>
            )}
            {sub.prepaid && sub.plan !== "starter" && !sub.cancelAtPeriodEnd && !sub.scheduledPlan && (
              <Button size="sm" variant={sub.status === "past_due" ? "default" : "outline"} disabled={busy !== null} onClick={() => void choose(current, sub.interval)}>
                {busy === current.id && <Loader2 className="animate-spin" />}
                Renew {current.name}
              </Button>
            )}
            {sub.cancelAtPeriodEnd && (sub.provider !== "razorpay" || sub.prepaid) ? (
              <Button size="sm" variant="outline" onClick={async () => { await post("/billing/subscription/resume"); toast.success("Subscription resumed"); void reload(); }}>
                Keep {current.name}
              </Button>
            ) : (
              sub.plan !== "starter" &&
              !sub.cancelAtPeriodEnd && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!(await confirm({ title: sub.status === "trialing" ? "End the trial now?" : `Cancel ${current.name}?`, description: sub.status === "trialing" ? "The workspace moves to Starter immediately." : `You keep ${current.name} until ${day(sub.currentPeriodEnd)}, then move to Starter.`, confirmLabel: "Cancel plan", danger: true }))) return;
                    try {
                      await post("/billing/subscription/cancel");
                      toast("Plan cancelled");
                      await Promise.all([reload(), load.workspace()]);
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  Cancel plan
                </Button>
              )
            )}
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {meter("Members", usage.members, current.limits.members)}
          {meter("Workers", usage.workers, current.limits.workers)}
          {meter("Connected apps", usage.connections, current.limits.connections)}
        </div>
      </Card>

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Plans</h3>
        <div className="ml-auto mr-2 flex items-center gap-2">
          {both && (
            <div className="inline-flex rounded-lg bg-muted p-0.5 text-[12.5px]" role="group" aria-label="Pay with">
              {(["razorpay", "stripe"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setVia(v)} aria-pressed={via === v} className={cn("rounded-md px-3 py-1.5 cursor-pointer", via === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>
                  {v === "razorpay" ? "Razorpay" : "Stripe"}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="inline-flex rounded-lg bg-muted p-0.5 text-[12.5px]" role="group" aria-label="Billing period">
          {[false, true].map((y) => (
            <button key={String(y)} onClick={() => setYearly(y)} className={cn("rounded-md px-3 py-1.5 cursor-pointer", yearly === y ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>
              {y ? "Yearly · 2 months free" : "Monthly"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {data.plans.map((p) => {
          const isCurrent = p.id === sub.plan && (p.price === 0 || sub.status === "trialing" || (sub.interval === "year") === yearly);
          const price = p.price === null ? "Custom" : p.price === 0 ? "₹0" : inr(yearly ? p.yearlyPrice ?? 0 : p.price);
          return (
            <div key={p.id} data-testid={`plan-${p.id}`} className={cn("flex flex-col rounded-2xl border bg-card p-5", p.id === sub.plan ? "border-primary shadow-[0_0_0_3px] shadow-primary/15" : "border-border")}>
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-semibold">{p.name}</p>
                {p.id === sub.plan && <Badge variant="primary">{sub.status === "trialing" ? "Trial" : "Current"}</Badge>}
              </div>
              <p className="mt-2 text-2xl font-semibold">{price}</p>
              <p className="text-[12px] text-muted-foreground">{p.price === null ? "talk to us" : p.price === 0 ? "free forever" : `+ GST per workspace / ${yearly ? "year" : "month"}`}</p>
              <p className="mt-2 text-[12.5px] text-muted-foreground">{p.description}</p>
              <ul className="mt-4 flex flex-1 flex-col gap-1.5 text-[13px]">
                {[`${formatCredits(p.credits)} credits / month`, limit(p.limits.members, "members"), limit(p.limits.workers, "Workers"), limit(p.limits.connections, "connected apps"), ...p.featureLabels].map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> {f}
                  </li>
                ))}
              </ul>
              <Button variant={isCurrent && sub.status !== "trialing" ? "secondary" : p.id === "business" ? "default" : "outline"} className="mt-4" disabled={(isCurrent && sub.status !== "trialing") || busy !== null} onClick={() => void choose(p)}>
                {busy === p.id && <Loader2 className="animate-spin" />}
                {isCurrent && sub.status !== "trialing" ? "Current plan" : p.id === "enterprise" ? "Talk to sales" : sub.status === "trialing" && p.id === sub.plan ? `Subscribe to ${p.name}` : `Choose ${p.name}`}
              </Button>
            </div>
          );
        })}
      </div>
      {!data.providers.razorpay && !data.providers.stripe && <p className="mt-2 text-[12px] text-muted-foreground">No payment provider is configured on this server — plan changes take effect immediately and are invoiced for offline payment.</p>}
    </>
  );
}

/** GST details printed on invoices. */
export function BillingProfileCard() {
  const [p, setP] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const fetchProfile = () => {
    setLoadError(null);
    get<Profile>("/billing/profile").then(setP, (e: Error) => setLoadError(e.message));
  };
  useEffect(fetchProfile, []);
  if (!p)
    return loadError ? (
      <LoadError compact message={loadError} onRetry={fetchProfile} />
    ) : (
      <Card className="p-5">
        <FormSkeleton rows={2} className="sm:grid sm:grid-cols-2 sm:gap-4" />
      </Card>
    );
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });
  return (
    <Card className="p-5">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            setP(await put<Profile>("/billing/profile", { legalName: p.legalName, gstin: p.gstin, address: p.address, email: p.email }));
            toast.success("Billing details saved");
          } catch (err) {
            toast.error((err as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <Field label="Legal name">
          <Input value={p.legalName} onChange={set("legalName")} placeholder="Kesar Foods Pvt Ltd" aria-label="Legal name" />
        </Field>
        <Field label="GSTIN" hint="Leave empty if you aren't GST-registered. Sets the place of supply.">
          <Input value={p.gstin} onChange={set("gstin")} placeholder="27AAKCK4410C1ZP" className="font-mono uppercase" maxLength={15} aria-label="GSTIN" />
        </Field>
        <Field label="Billing address">
          <Input value={p.address} onChange={set("address")} placeholder="Street, city, PIN" aria-label="Billing address" />
        </Field>
        <Field label="Invoice email">
          <Input type="email" value={p.email} onChange={set("email")} placeholder="accounts@company.in" aria-label="Invoice email" />
        </Field>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" size="sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Save billing details
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Tax invoices with PDF download. */
export function LiveInvoices() {
  const [rows, setRows] = useState<Invoice[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const load = () =>
      get<{ data: Invoice[] }>("/billing/invoices").then(
        (r) => (setRows(r.data), setLoadError(null)),
        (e: Error) => setLoadError(e.message),
      );
    void load();
    window.addEventListener(BILLING_CHANGED, load);
    return () => window.removeEventListener(BILLING_CHANGED, load);
  }, [attempt]);
  if (rows === null && loadError) return <LoadError compact message={loadError} onRetry={() => { setLoadError(null); setAttempt((n) => n + 1); }} />;
  return (
    <Card className="divide-y divide-border" data-testid="invoices">
      {rows === null && <ListSkeleton className="p-3" rows={3} dense label="Loading invoices…" />}
      {rows?.length === 0 && <p className="px-5 py-4 text-[13px] text-muted-foreground">No invoices yet — they appear here for every subscription charge and credit purchase.</p>}
      {rows?.map((i) => (
        <div key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13px]">
          <Receipt className="size-4 text-muted-foreground" />
          <span className="font-mono text-[12px]">{i.number}</span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {i.description} · {day(i.issuedAt)}
          </span>
          <span className="text-[11.5px] text-muted-foreground tabular-nums">{i.igst ? `IGST ${inr(i.igst)}` : i.cgst ? `CGST+SGST ${inr(i.cgst + i.sgst)}` : "Zero-rated"}</span>
          <span className="font-medium tabular-nums">{inr(i.total)}</span>
          <Badge variant={i.status === "paid" ? "success" : i.status === "due" ? "warning" : "default"} className="capitalize">
            {i.status}
          </Badge>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Download ${i.number}`}
            onClick={async () => {
              try {
                downloadFile(`${i.number.replaceAll("/", "-")}.pdf`, await apiBlob(`/billing/invoices/${i.id}/pdf`));
              } catch (e) {
                toast.error((e as Error).message);
              }
            }}
          >
            <Download />
          </Button>
        </div>
      ))}
    </Card>
  );
}
