"use client";
import { WorkerIcon } from "@/components/ui/worker-icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, CheckCheck, Headset, Lightbulb, Plug, Sparkles, Store, Target, TriangleAlert, Workflow } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip as RTooltip, XAxis } from "recharts";
import { PageContainer } from "@/components/shell/app-shell";
import { Composer } from "@/components/chat/composer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Stat, StatusDot } from "@/components/ui/misc";
import { BUILT_IN_APPS, GetStarted } from "@/components/home/get-started";
import { AppLogo, AppStack } from "@/components/brand/app-logo";
import { useApp, useFlag } from "@/lib/store";
import { runAgent } from "@/lib/simulate";
import { useT, type TKey } from "@/lib/i18n";
import { toast } from "sonner";
import { appById } from "@/lib/apps";
import { useEffect, useState } from "react";
import { get, isLive } from "@/lib/api";
import { formatCredits } from "@/lib/utils";
import { useSuggestions } from "@/lib/suggestions";
import { ListSkeleton, LoadError, Skeleton, StatTilesSkeleton, useLiveStatus } from "@/components/ui/skeleton";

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
  // Turned off for this workspace in the Anvita console: Medha doesn't suggest automations at all.
  const suggestionsOn = useFlag("proactive_suggestions");
  useEffect(() => void loadSuggestions(), [loadSuggestions]);
  const visibleSuggestions = (liveSuggestions ?? []).map((s) => ({ id: s.id, title: s.title, evidence: s.evidence, apps: s.apps, saving: `${s.occurrences}× asked`, prompt: s.prompt }));
  const connections = useApp((s) => s.connections);
  const credits = useApp((s) => s.creditsUsed);
  const creditsTotal = useApp((s) => s.creditsTotal);
  const unhealthy = connections.filter((c) => c.status !== "healthy" && !BUILT_IN_APPS.includes(c.appId));
  const totalRuns = (usage ?? []).reduce((n, d) => n + d.runs, 0);
  const finished = runs.filter((r) => r.status === "succeeded" || r.status === "failed");
  const successRate = finished.length ? Math.round((finished.filter((r) => r.status === "succeeded").length / finished.length) * 100) : null;
  const { ready, error: loadError, retry } = useLiveStatus();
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

      {ready && <GetStarted />}

      {loadError && <LoadError className="mt-6" message={loadError} onRetry={retry} compact />}

      {!ready ? (
        <StatTilesSkeleton className="mt-6" />
      ) : (
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Runs · 30 days" value={usage?.length ? totalRuns : "—"} hint={usage?.length ? (!totalRuns ? "No runs yet" : successRate === null ? "Ask Medha and Worker runs" : `${successRate}% of Worker runs succeeded`) : undefined} />
        <Stat label="Pending approvals" value={ready ? approvals.length : "—"} hint={ready ? (approvals.length ? "Waiting on your team" : "Nothing waiting") : undefined} />
        <Stat label="Open handoffs" value={ready ? openHandoffs.length : "—"} hint={ready ? (openHandoffs.length ? "Customers waiting for a person" : "No one waiting") : undefined} />
        <Stat label="Credits used" value={ready ? formatCredits(credits) : "—"} hint={ready && creditsTotal ? `of ${formatCredits(creditsTotal)} this cycle` : undefined} />
      </div>
      )}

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
            {!ready && <ListSkeleton rows={3} />}
            {ready && !approvals.length && !openHandoffs.length && !unhealthy.length && (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl bg-success-soft text-success">
                  <CheckCheck className="size-5" />
                </span>
                <p className="text-[14px] font-medium">Nothing needs you right now</p>
                <p className="max-w-sm text-[12.5px] text-muted-foreground">Approvals before Medha sends, pays or changes records, customer handoffs and app problems show up here.</p>
              </div>
            )}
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
            {unhealthy.map((c) => (
              <Link key={c.appId} href="/integrations" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-subtle">
                <span className="flex size-8 items-center justify-center rounded-lg bg-danger-soft text-danger">
                  <TriangleAlert className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{appById[c.appId]?.name ?? c.appId} needs to be reconnected</p>
                  <p className="truncate text-[12px] text-muted-foreground">{c.statusDetail || "Workers that use it will pause until it's fixed"}</p>
                </div>
                <Badge variant="danger">{c.status}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Work done by Medha</CardTitle>
            <p className="text-[12.5px] text-muted-foreground">Runs per day, last 30 days</p>
          </CardHeader>
          <CardContent>
            <div className="relative h-40">
              {!usage && <Skeleton className="absolute inset-0 z-10 rounded-lg" />}
              {usage && usage.length > 0 && !totalRuns && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 text-center">
                  <Activity className="size-5 text-muted-foreground" />
                  <p className="text-[13px] font-medium">No runs yet</p>
                  <p className="max-w-[16rem] text-[12px] text-muted-foreground">Daily Worker runs appear here once your first Worker goes live.</p>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={usage ?? []} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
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
                { icon: Plug, label: "Connected apps", value: String(connections.filter((c) => !BUILT_IN_APPS.includes(c.appId)).length) },
                { icon: Target, label: "Success rate", value: successRate === null ? "—" : `${successRate}%` },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-xl bg-muted/60 py-2">
                  <Icon className="mx-auto size-4 text-muted-foreground" />
                  {ready ? <p className="mt-1 text-[14px] font-semibold">{value}</p> : <Skeleton className="mx-auto mt-1.5 h-4 w-8" />}
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {suggestionsOn && (
        <section id="suggestions" className="mt-6 scroll-mt-20">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb className="size-4 text-saffron" />
            <h2 className="text-[15px] font-semibold">{t("home.suggestions")}</h2>
            {visibleSuggestions.length > 0 && <Badge variant="saffron">{visibleSuggestions.length} new</Badge>}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {liveSuggestions === null &&
              [0, 1, 2].map((i) => (
                <Card key={i} className="flex flex-col gap-3 p-4" aria-hidden>
                  <div className="flex justify-between">
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="mt-2 h-8 w-full rounded-lg" />
                </Card>
              ))}
            {liveSuggestions !== null && visibleSuggestions.length === 0 && <p className="text-[13px] text-muted-foreground md:col-span-3">You're all caught up — Medha will suggest more automations as it notices repeated work.</p>}
            {visibleSuggestions.map((s) => (
              <Card key={s.id} className="flex flex-col p-4">
                <div className="flex items-center justify-between">
                  <AppStack apps={s.apps} size={22} />
                  <Badge variant="success">{s.saving}</Badge>
                </div>
                <p className="mt-3 text-[14px] font-medium leading-snug">{s.title}</p>
                <p className="mt-1 flex-1 text-[12.5px] text-muted-foreground">{s.evidence}</p>
                <div className="mt-4 flex gap-2">
                  {(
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
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void decide(s.id, "dismiss").catch((e: Error) => toast.error(e.message));
                      toast("Suggestion dismissed — Medha won't suggest it again");
                    }}
                  >
                    {t("home.notnow")}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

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
            {!ready && <ListSkeleton rows={4} dense />}
            {ready && !workers.length && (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Workflow className="size-5" />
                </span>
                <p className="text-[14px] font-medium">No AI Workers yet</p>
                <p className="max-w-sm text-[12.5px] text-muted-foreground">Workers run a job on their own — on a schedule, a trigger or a channel — and ask before anything risky.</p>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  <Button asChild size="sm">
                    <Link href="/workers/new">
                      <Sparkles /> Create a Worker
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/marketplace">
                      <Store /> Browse Marketplace
                    </Link>
                  </Button>
                </div>
              </div>
            )}
            {workers.slice(0, 5).map((w) => (
              <Link key={w.id} href={`/workers/${w.id}`} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <WorkerIcon emoji={w.emoji} color={w.color} size={36} />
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
            {!ready && <ListSkeleton rows={5} dense avatar={false} />}
            {ready && !runs.length && (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Activity className="size-5" />
                </span>
                <p className="text-[14px] font-medium">No Worker runs yet</p>
                <p className="max-w-sm text-[12.5px] text-muted-foreground">Every run shows up here the moment it starts, with its status as it changes.</p>
              </div>
            )}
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
  // null until loaded; [] when the request failed (the chart then shows its zero state).
  const [data, setData] = useState<{ day: string; runs: number }[] | null>(null);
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
      .catch(() => setData([]));
  }, []);
  return data;
}
