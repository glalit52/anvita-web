"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Headset, Lightbulb, Sparkles, TriangleAlert, Workflow, Zap } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip as RTooltip, XAxis } from "recharts";
import { PageContainer } from "@/components/shell/app-shell";
import { Composer } from "@/components/chat/composer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Stat, StatusDot } from "@/components/ui/misc";
import { AppLogo, AppStack } from "@/components/brand/app-logo";
import { useApp } from "@/lib/store";
import { runAgent } from "@/lib/simulate";
import { useT, type TKey } from "@/lib/i18n";
import { toast } from "sonner";
import { appById } from "@/lib/apps";
import { useEffect, useState } from "react";
import { get, isLive } from "@/lib/api";
import { formatCredits } from "@/lib/utils";
import { useSuggestions } from "@/lib/suggestions";

const quickPrompts = [
  "Compare last week's ad spend with HubSpot deals and make a PDF",
  "Why did RTO go up in Tamil Nadu this month? Make a chart",
  "Reconcile September GST purchase register and list mismatches",
  "Research our top 5 competitors' Diwali pricing into a sheet",
];

function greetingKey(): TKey {
  const h = new Date().getHours();
  return h < 12 ? "home.greeting.morning" : h < 17 ? "home.greeting.afternoon" : "home.greeting.evening";
}

export default function HomePage() {
  const router = useRouter();
  const createThread = useApp((s) => s.createThread);
  const allApprovals = useApp((s) => s.approvals);
  const approvals = allApprovals.filter((a) => a.status === "pending");
  const workers = useApp((s) => s.workers);
  const dismissed = useApp((s) => s.dismissedSuggestions);
  const dismiss = useApp((s) => s.dismissSuggestion);
  const inboxState = useApp((s) => s.inboxState);
  const inbox = useApp((s) => s.inbox);
  const runs = useApp((s) => s.runs);
  const usage = useDailyRuns();
  const firstName = useApp((s) => s.profile.name.split(" ")[0]);
  const t = useT();
  const live = isLive();
  const liveSuggestions = useSuggestions((s) => s.items);
  const loadSuggestions = useSuggestions((s) => s.load);
  const decide = useSuggestions((s) => s.decide);
  useEffect(() => void loadSuggestions(), [loadSuggestions]);
  const visibleSuggestions = (liveSuggestions ?? []).map((s) => ({ id: s.id, title: s.title, evidence: s.evidence, apps: s.apps, saving: `${s.occurrences}× asked`, prompt: s.prompt }));
  const connections = useApp((s) => s.connections);
  const credits = useApp((s) => s.creditsUsed);
  const ready = useApp((s) => s.liveReady);
  const openHandoffs = inbox.filter((c) => !inboxState[c.id]?.resolved);

  const ask = (text: string) => {
    const id = createThread(text.length > 48 ? text.slice(0, 46) + "…" : text);
    runAgent(id, text);
    router.push(`/chat/${id}`);
  };

  return (
    <PageContainer>
      <section className="relative overflow-hidden rounded-3xl border border-border bg-card px-5 py-8 shadow-soft md:px-10 md:py-10">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-60 rounded-full bg-saffron/15 blur-3xl" />
        <div className="relative mx-auto max-w-3xl">
          <p className="text-[13px] font-medium text-muted-foreground" suppressHydrationWarning>
            {t(greetingKey())}, {firstName} 👋
          </p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-balance md:text-[30px]">{t("home.title")}</h1>
          <Composer className="mt-5" size="lg" onSubmit={ask} autoFocus />
          <div className="mt-3 flex flex-wrap gap-2">
            {quickPrompts.map((p) => (
              <button key={p} onClick={() => ask(p)} className="rounded-full border border-border bg-subtle px-3 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground cursor-pointer">
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Runs · 30 days" value={usage.length ? usage.reduce((n, d) => n + d.runs, 0) : "—"} />
        <Stat label="Pending approvals" value={ready ? approvals.length : "—"} />
        <Stat label="Open handoffs" value={ready ? openHandoffs.length : "—"} />
        <Stat label="Credits used" value={ready ? formatCredits(credits) : "—"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t("home.attention")}</CardTitle>
              <p className="text-[12.5px] text-muted-foreground">{t("home.attention.sub")}</p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/approvals">
                {t("common.viewAll")} <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {approvals.slice(0, 3).map((a) => (
              <Link key={a.id} href="/approvals" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-subtle">
                <AppLogo appId={a.appId} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{a.title}</p>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {a.requestedBy.name} · {a.createdAt} · expires in {a.expiresIn}
                  </p>
                </div>
                <Badge variant={a.risk === "high" ? "danger" : a.risk === "medium" ? "warning" : "default"}>{a.risk} risk</Badge>
                <Badge variant="saffron">Approve</Badge>
              </Link>
            ))}
            {openHandoffs.slice(0, 1).map((c) => (
              <Link key={c.id} href="/inbox" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-subtle">
                <span className="flex size-8 items-center justify-center rounded-lg bg-info-soft text-info">
                  <Headset className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">
                    {c.customer} handed off by {c.worker}
                  </p>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {c.reason} · waiting {c.waiting}
                  </p>
                </div>
                <Badge variant="info">Take over</Badge>
              </Link>
            ))}
            {connections.filter((c) => c.status !== "healthy").map((c) => (
              <Link key={c.appId} href="/integrations" className="flex items-center gap-3 rounded-xl border p-3">
                <TriangleAlert className="size-4 text-danger" />
                <span>{appById[c.appId]?.name ?? c.appId} requires attention</span>
                <Badge variant="danger">{c.status}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Work done by Anvita</CardTitle>
            <p className="text-[12.5px] text-muted-foreground">Runs per day, last 30 days</p>
          </CardHeader>
          <CardContent>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={usage} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="runsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" hide />
                  <RTooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} />
                  <Area type="monotone" dataKey="runs" stroke="var(--primary)" strokeWidth={2} fill="url(#runsFill)" name="Runs" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { icon: Workflow, label: "Live Workers", value: String(workers.filter((w) => w.status === "live" || w.status === "canary").length) },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-xl bg-muted/60 py-2">
                  <Icon className="mx-auto size-4 text-muted-foreground" />
                  <p className="mt-1 text-[14px] font-semibold">{value}</p>
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <section id="suggestions" className="mt-6 scroll-mt-20">
        <div className="mb-3 flex items-center gap-2">
          <Lightbulb className="size-4 text-saffron" />
          <h2 className="text-[15px] font-semibold">{t("home.suggestions")}</h2>
          {visibleSuggestions.length > 0 && <Badge variant="saffron">{visibleSuggestions.length} new</Badge>}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {visibleSuggestions.length === 0 && <p className="text-[13px] text-muted-foreground md:col-span-3">You're all caught up — Anvita will suggest more automations as it notices repeated work.</p>}
          {visibleSuggestions.map((s) => (
            <Card key={s.id} className="flex flex-col p-4">
              <div className="flex items-center justify-between">
                <AppStack apps={s.apps} size={22} />
                <Badge variant="success">{s.saving}</Badge>
              </div>
              <p className="mt-3 text-[14px] font-medium leading-snug">{s.title}</p>
              <p className="mt-1 flex-1 text-[12.5px] text-muted-foreground">{s.evidence}</p>
              <div className="mt-4 flex gap-2">
                {((
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      void decide(s.id, "accept").catch(() => {});
                      router.push(`/workers/new?prompt=${encodeURIComponent(s.prompt)}`);
                    }}
                  >
                    <Sparkles /> {t("home.automate")}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void decide(s.id, "dismiss").catch((e: Error) => toast.error(e.message));
                    toast("Suggestion dismissed — Anvita won't suggest it again");
                  }}
                >
                  {t("home.notnow")}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>AI Workers</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/workers">
                All Workers <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col divide-y divide-border">
            {workers.slice(0, 5).map((w) => (
              <Link key={w.id} href={`/workers/${w.id}`} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="flex size-9 items-center justify-center rounded-xl text-lg" style={{ background: w.color + "1f" }}>
                  {w.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{w.name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {w.trigger} · last run {w.lastRun}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-[13px] font-medium tabular-nums">{w.runs30d.toLocaleString("en-IN")}</p>
                  <p className="text-[11px] text-muted-foreground">runs / 30d</p>
                </div>
                <StatusDot tone={w.status === "live" ? "success" : w.status === "canary" ? "warning" : "muted"} pulse={w.status === "live"} />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Live activity</CardTitle>
            <Badge variant="success">
              <StatusDot tone="success" pulse /> streaming
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {runs.slice(0, 6).map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-lg px-1 py-1.5 text-[13px]">
                <span className="w-16 shrink-0 font-mono text-[11.5px] text-muted-foreground">{r.startedAt}</span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{r.worker}</span> <span className="text-muted-foreground">· {r.trigger}</span>
                </span>
                <Badge variant={r.status === "succeeded" ? "success" : r.status === "failed" ? "danger" : r.status === "running" ? "info" : "warning"}>
                  {r.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}

function useDailyRuns() {
  const [data, setData] = useState<{ day: string; runs: number }[]>([]);
  useEffect(() => {

    get<{ byDay: { day: string; runs: number }[] }>("/analytics/overview?days=30")
      .then((r) => {
        const byDay = new Map(r.byDay.map((d) => [d.day, d.runs]));
        setData(
          Array.from({ length: 30 }, (_, i) => {
            const d = new Date(Date.now() - (29 - i) * 86400_000);
            const key = d.toISOString().slice(0, 10);
            return { day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), runs: byDay.get(key) ?? 0 };
          }),
        );
      })
      .catch(() => {});
  }, []);
  return data;
}
