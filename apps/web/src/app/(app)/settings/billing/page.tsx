"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, CreditCard, Download, Loader2, Smartphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SectionHeader, SettingRow } from "@/components/settings-section";
import { Field } from "@/components/settings/field";
import { useApp, useSetting } from "@/lib/store";
import { downloadFile } from "@/lib/download";
import { get, isLive, patch } from "@/lib/api";
import { checkout, reconcileBilling, useBillingInfo, verifyStripeReturn, type BillingInfo, type PayProvider } from "@/lib/billing";
import { BillingProfileCard, LiveInvoices, LivePlans } from "@/components/settings/live-billing";
import { CreditLedger } from "@/components/settings/credit-ledger";
import { cn, formatCredits, sleep } from "@/lib/utils";
import { LoadError, Loading, Skeleton, useLiveStatus } from "@/components/ui/skeleton";

const plans = [
  { name: "Starter", price: "₹0", sub: "trial credits", features: ["2,000 trial credits", "Slack or WhatsApp", "Ask Medha + 1 Worker"] },
  { name: "Team", price: "₹4,999", sub: "per workspace / month", features: ["50,000 credits", "All chat channels", "Unlimited Workers", "Approvals & audit log"] },
  { name: "Business", price: "₹19,999", sub: "per workspace / month", features: ["2,00,000 credits", "Studio + evals + versions", "Voice Workers", "SSO & SCIM"] },
  { name: "Enterprise", price: "Custom", sub: "outcome-based pricing", features: ["Pay per resolved outcome", "VPC / on-prem", "Custom DPA & SLAs", "Dedicated success team"] },
];

const packs = [
  { credits: 50000, price: 4999 },
  { credits: 100000, price: 8999, tag: "Save 10%" },
  { credits: 250000, price: 19999, tag: "Save 20%" },
];

const invoices = [
  { id: "INV-2026-10", date: "01 Oct 2026", amount: 23599 },
  { id: "INV-2026-09", date: "01 Sep 2026", amount: 23599 },
  { id: "INV-2026-08", date: "01 Aug 2026", amount: 5899 },
];

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

function TopUpDialog({ open, onOpenChange, payment, info }: { open: boolean; onOpenChange: (o: boolean) => void; payment: string; info: BillingInfo | null }) {
  const buy = useApp((s) => s.buyCredits);
  const profile = useApp((s) => s.profile);
  const [pick, setPick] = useState(1);
  const [paying, setPaying] = useState(false);
  // Live: prices come from the server (incl. volume discount); tax is added at checkout.
  const livePacks = (info?.packs.length) ? info.packs.map((p) => ({ credits: p.credits, price: p.price, tag: p.discount ? `Save ${Math.round(p.discount * 100)}%` : undefined, total: p.total })) : null;
  const list: { credits: number; price: number; tag?: string; total?: number }[] = livePacks ?? packs;
  const pack = list[Math.min(pick, list.length - 1)];
  const both = !!(info?.razorpay && info?.stripe);
  const [via, setVia] = useState<PayProvider>("razorpay");
  const chosen: PayProvider | null = both ? via : info?.razorpay ? "razorpay" : info?.stripe ? "stripe" : null;
  const provider = chosen === "razorpay" ? "Razorpay (UPI, cards, netbanking, wallets)" : chosen === "stripe" ? "Stripe Checkout (cards and local methods)" : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Buy a credit top-up</DialogTitle>
        <DialogDescription className="mt-1">Top-up credits never expire and are used after your monthly plan credits.</DialogDescription>
        <div className="mt-5 grid gap-2">
          {list.map((p, i) => (
            <button
              key={p.credits}
              onClick={() => setPick(i)}
              className={cn("flex items-center gap-3 rounded-xl border p-3.5 text-left cursor-pointer", pick === i ? "border-primary bg-primary-soft/40" : "border-border hover:bg-subtle")}
            >
              <span className={cn("flex size-4 items-center justify-center rounded-full border", pick === i ? "border-primary" : "border-input")}>{pick === i && <span className="size-2 rounded-full bg-primary" />}</span>
              <span className="flex-1 text-[14px] font-medium tabular-nums">{formatCredits(p.credits)} credits</span>
              {p.tag && <Badge variant="success">{p.tag}</Badge>}
              <span className="text-[14px] font-semibold tabular-nums">{inr(p.price)}</span>
            </button>
          ))}
        </div>
        {both && <ProviderPicker value={via} onChange={setVia} />}
        <p className="mt-3 text-[12px] text-muted-foreground">
          + {Math.round((info?.taxRate ?? 0.18) * 100)}% GST ({inr(Math.round(pack.price * (info?.taxRate ?? 0.18)))}) · {((provider ? `pay with ${provider}` : "checkout unavailable until a payment provider is configured"))}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={paying || !provider || !info?.packs.length}
            onClick={async () => {
              setPaying(true);
              if ((provider)) {
                try {
                  const result = await checkout(pack.credits, { name: profile.name, email: profile.email }, chosen ?? undefined);
                  if (result === "paid") {
                    toast.success(`${formatCredits(pack.credits)} credits added`);
                    onOpenChange(false);
                  }
                  if (result === "pending") {
                    toast("Payment received — it's still processing at the provider. Credits are added automatically once it clears.");
                    onOpenChange(false);
                  }
                  if (result === "redirected") return;
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Payment failed");
                }
                setPaying(false);
                return;
              }
              setPaying(false);
            }}
          >
            {paying ? <Loader2 className="animate-spin" /> : <CreditCard />} Pay {inr(pack.total ?? Math.round(pack.price * (1 + (info?.taxRate ?? 0.18))))}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PaymentDialog({ open, onOpenChange, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; onSave: (label: string) => void }) {
  const [method, setMethod] = useState<"upi" | "card">("upi");
  const [upi, setUpi] = useState("");
  const [card, setCard] = useState("");
  const [exp, setExp] = useState("");
  const [touched, setTouched] = useState(false);
  const upiOk = /^[\w.\-]{2,}@[a-z]{2,}$/i.test(upi.trim());
  const digits = card.replace(/\D/g, "");
  const cardOk = digits.length >= 15 && digits.length <= 16 && /^\d{2}\/\d{2}$/.test(exp);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Update payment method</DialogTitle>
        <div className="mt-4 inline-flex rounded-lg bg-muted p-0.5 text-[12.5px]">
          {(["upi", "card"] as const).map((m) => (
            <button key={m} onClick={() => setMethod(m)} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 cursor-pointer", method === m ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>
              {m === "upi" ? <Smartphone className="size-3.5" /> : <CreditCard className="size-3.5" />} {m === "upi" ? "UPI AutoPay" : "Card"}
            </button>
          ))}
        </div>
        <form
          className="mt-4 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (method === "upi" ? !upiOk : !cardOk) return;
            onSave(method === "upi" ? `UPI AutoPay · ${upi.trim()}` : `Card ending ${digits.slice(-4)} · exp ${exp}`);
          }}
        >
          {method === "upi" ? (
            <Field label="UPI ID" hint="You'll approve a one-time AutoPay mandate in your UPI app." error={touched && !upiOk ? "Enter a valid UPI ID like name@okhdfc" : undefined}>
              <Input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="priya@okicici" autoFocus />
            </Field>
          ) : (
            <>
              <Field label="Card number" error={touched && !(digits.length >= 15 && digits.length <= 16) ? "Enter a valid card number" : undefined}>
                <Input inputMode="numeric" value={card} onChange={(e) => setCard(e.target.value.replace(/[^\d ]/g, "").slice(0, 19))} placeholder="4111 1111 1111 1111" autoFocus />
              </Field>
              <Field label="Expiry (MM/YY)" error={touched && !/^\d{2}\/\d{2}$/.test(exp) ? "Use MM/YY" : undefined}>
                <Input value={exp} onChange={(e) => setExp(e.target.value.slice(0, 5))} placeholder="08/29" className="w-28" />
              </Field>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save payment method</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function BillingPage() {
  const workspace = useApp((s) => s.workspaceInfo);
  const { info: billing, payments, refresh: refreshBilling } = useBillingInfo();
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("checkout");
    const sessionId = q.get("session_id");
    if (c) window.history.replaceState(null, "", window.location.pathname);
    if (c === "cancelled") toast("Checkout cancelled");
    void (async () => {
      if (c === "success" && sessionId) {
        try {
          const r = await verifyStripeReturn(sessionId);
          if (r.status === "paid") toast.success(r.kind === "credits" ? `${formatCredits(r.credits ?? 0)} credits added` : `Payment confirmed — you're on the ${r.plan ? r.plan[0].toUpperCase() + r.plan.slice(1) : "new"} plan`);
          else if (r.status === "pending") toast("Payment received — it's still processing at Stripe. We'll apply it automatically once it clears.");
          else toast.error("The payment didn't go through. No charge was applied.");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't confirm the payment yet — we'll keep checking");
        }
      } else if (c === "success") toast.success("Payment received — confirming with the provider");
      // Pick up anything unfinished: a tab closed mid-payment, or a payment that cleared later.
      await reconcileBilling().then((n) => n > 0 && toast.success("A pending payment was confirmed"), () => {});
    })();
  }, []);
  const used = useApp((s) => s.creditsUsed);
  const total = useApp((s) => s.creditsTotal);
  const { ready, error: loadError, retry } = useLiveStatus();
  const log = useApp((s) => s.log);
  const [plan, setPlan] = useSetting<string>("billing.plan", "Business");
  const [payment, setPayment] = useSetting<string>("billing.payment", "UPI AutoPay · priya@okicici");
  // Live: limits the API enforces (0 = none). Demo: sample values.
  const live = isLive();
  const [capRaw, setCap] = useSetting<string>(("billing.monthlyCap"), ("0"));
  const [askRaw, setAsk] = useSetting<string>(("billing.runCap"), ("0"));
  const cap = String(capRaw);
  const ask = String(askRaw);
  const [monthUsed, setMonthUsed] = useState<number | null>(null);
  useEffect(() => {
    get<{ usedThisMonth: number }>("/billing/limits").then((r) => setMonthUsed(r.usedThisMonth), () => {});
  }, [live]);
  const [alerts, setAlerts] = useSetting<boolean>("billing.alerts", true);
  const [capDraft, setCapDraft] = useState(cap);
  const [askDraft, setAskDraft] = useState(ask);
  // The saved values can arrive after the page renders (live mode loads them from the API).
  useEffect(() => setCapDraft(cap), [cap]);
  useEffect(() => setAskDraft(ask), [ask]);
  const [topUp, setTopUp] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const pct = total ? (used / total) * 100 : 0;
  const dirty = capDraft !== cap || askDraft !== ask;

  return (
    <>
      <SectionHeader
        title="Billing & usage"
        description="Credits are per workspace — not per seat. Invite your whole team."
      />
      {!ready ? (
        loadError ? (
          <LoadError message={loadError} onRetry={retry} />
        ) : (
          <Card className="p-5">
            <Loading label="Loading credit usage…">
              <Skeleton className="h-3 w-56" />
              <Skeleton className="mt-3 h-7 w-44" />
              <Skeleton className="mt-5 h-2 w-full rounded-full" />
              <Skeleton className="mt-3 h-3 w-72 max-w-full" />
            </Loading>
          </Card>
        )
      ) : (
      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12.5px] text-muted-foreground">Credits used this cycle · renews {workspace.renewsOn}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatCredits(used)} <span className="text-[14px] font-normal text-muted-foreground">/ {formatCredits(total)}</span>
            </p>
          </div>
          <Button variant="outline" onClick={() => setTopUp(true)}>
            Buy top-up
          </Button>
        </div>
        <Progress value={pct} className="mt-4 h-2" tone={pct > 80 ? "warning" : "primary"} />
        <p className="mt-2 text-[12px] text-muted-foreground">
          {formatCredits(Math.max(0, total - used))} credits left · at the current pace you'll use ~{formatCredits(Math.round(used * 1.5))} this cycle.
        </p>
      </Card>
      )}

      {((
        <LivePlans />
      ))}

      <h3 className="mb-3 mt-8 text-[15px] font-semibold">Budgets & alerts</h3>
      <Card>
        <SettingRow
          title={("Monthly spend limit (credits)")}
          description={(`New tasks are refused and running ones stop once this month's usage reaches the limit. 0 = no limit.${monthUsed !== null ? ` Used this month: ${formatCredits(monthUsed)}.` : ""}`)}
        >
          {ready ? <Input inputMode="numeric" value={capDraft} onChange={(e) => setCapDraft(e.target.value.replace(/\D/g, ""))} className="w-36" aria-label="Monthly cap" /> : <Skeleton className="h-9 w-36 rounded-lg" />}
        </SettingRow>
        <SettingRow
          title={("Limit per task (credits)")}
          description={("A single task or Worker run stops when it uses more than this. 0 = no limit.")}
        >
          {ready ? <Input inputMode="numeric" value={askDraft} onChange={(e) => setAskDraft(e.target.value.replace(/\D/g, ""))} className="w-36" aria-label="Ask above" /> : <Skeleton className="h-9 w-36 rounded-lg" />}
        </SettingRow>
        <SettingRow title="Alerts" description="Notify owners at 50%, 80% and 100% of the monthly plan">
          <Switch checked={alerts} onCheckedChange={(v) => { setAlerts(v); toast.success(`Budget alerts ${v ? "on" : "off"}`); }} aria-label="Budget alerts" />
        </SettingRow>
        <div className="flex justify-end gap-2 px-5 py-3">
          <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => { setCapDraft(cap); setAskDraft(ask); }}>
            Discard
          </Button>
          <Button
            size="sm"
            disabled={!dirty || !capDraft || !askDraft}
            onClick={async () => {
              {
                try {
                  const next = await patch<Record<string, string | number | boolean>>("/workspace/settings", { "billing.monthlyCap": Number(capDraft), "billing.runCap": Number(askDraft) });
                  useApp.setState({ settings: next });
                  toast.success("Spend limits saved");
                } catch (e) {
                  toast.error((e as Error).message);
                }
                return;
              }
              setCap(capDraft);
              setAsk(askDraft);
              log("billing.budget_updated", `cap ${capDraft}, ask above ${askDraft}`);
              toast.success("Budgets saved");
            }}
          >
            Save budgets
          </Button>
        </div>
      </Card>

      {((
        <>
          <h3 className="mb-3 mt-8 text-[15px] font-semibold">Billing details (GST)</h3>
          <BillingProfileCard />
        </>
      ))}

      <h3 className="mb-3 mt-8 text-[15px] font-semibold">Invoices</h3>
      {((
        <LiveInvoices />
      ))}

      <h3 className="mb-1 mt-8 text-[15px] font-semibold">Credit ledger</h3>
      <p className="mb-3 text-[12.5px] text-muted-foreground">Every credit added to or used by this workspace, with the run or conversation it went to.</p>
      <CreditLedger />

      <TopUpDialog key={topUp ? "t-open" : "t-closed"} open={topUp} onOpenChange={(o) => { setTopUp(o); if (!o) refreshBilling(); }} payment={payment} info={billing} />
      <PaymentDialog
        key={payOpen ? "p-open" : "p-closed"}
        open={payOpen}
        onOpenChange={setPayOpen}
        onSave={(label) => {
          setPayment(label);
          log("billing.payment_method_updated", label);
          toast.success("Payment method updated");
          setPayOpen(false);
        }}
      />
    </>
  );
}

function ProviderPicker({ value, onChange }: { value: PayProvider; onChange: (v: PayProvider) => void }) {
  return (
    <div className="mt-4 inline-flex rounded-lg bg-muted p-0.5 text-[12.5px]" role="group" aria-label="Pay with">
      {(["razorpay", "stripe"] as const).map((v) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v} className={cn("rounded-md px-3 py-1.5 cursor-pointer", value === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>
          {v === "razorpay" ? "Razorpay · UPI, cards, netbanking" : "Stripe · cards"}
        </button>
      ))}
    </div>
  );
}
