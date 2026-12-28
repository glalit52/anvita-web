"use client";
import { WorkerIcon } from "@/components/ui/worker-icon";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { ChartColumn, Download, MessageSquare, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageContainer } from "@/components/shell/app-shell";
import { EmptyState, PageHeader, Stat } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented } from "@/components/ui/tabs";
import { Select } from "@/components/ui/input";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useApp } from "@/lib/store";
interface DailyUsage {
  day: string;
  agent: number;
  workers: number;
  voice: number;
  runs: number;
  automated: number;
}
import { get, isLive } from "@/lib/api";
import { downloadCSV } from "@/lib/download";
import { formatCredits } from "@/lib/utils";
import { LoadError, PanelSkeleton, Skeleton, StatTilesSkeleton } from "@/components/ui/skeleton";

const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12, color: "var(--foreground)" };
const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" };
const RUPEES_PER_CREDIT = 0.045;

type Range = "7" | "30" | "90";
type SeriesKey = "workers" | "agent" | "voice";

const allSeries: { key: SeriesKey; label: string; color: string }[] = [
  { key: "workers", label: "AI Workers", color: "var(--series-1)" },
  { key: "agent", label: "Ask Medha", color: "var(--series-2)" },
  { key: "voice", label: "Voice", color: "var(--series-3)" },
];

function pctDelta(cur: number, prev: number | null, invert = false) {
  if (prev === null || prev === 0) return undefined;
  const d = ((cur - prev) / prev) * 100;
  const sign = d >= 0 ? "+" : "−";
  return { value: `${sign}${Math.abs(d).toFixed(0)}%`, positive: invert ? d <= 0 : d >= 0 };
}

interface Overview {
  reviewed: number;
  runs: number;
  succeeded: number;
  failed: number;
  byDay: { day: string; runs: number; agent: number; workers: number; automated: number }[];
  byMember: { name: string; runs: number; credits: number; succeeded: number }[];
  byWorker: { workerId: string; name: string; emoji: string; color?: string; runs: number; succeeded: number; credits: number }[];
}

function useLiveUsage(days: number, workerId: string) {
  const [series, setSeries] = useState<DailyUsage[] | null>(null);
  const filter = workerId === "all" ? "" : `&workerId=${encodeURIComponent(workerId)}`;
  const [period, setPeriod] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {

    let active = true;
    setSeries(null);
    get<Overview>(`/analytics/overview?days=90${filter}`)
      .then((o) => {
        if (!active) return;
        const map = new Map(o.byDay.map((d) => [d.day, d]));
        setSeries(
          Array.from({ length: 90 }, (_, i) => {
            const date = new Date(Date.now() - (89 - i) * 86400_000);
            const d = map.get(date.toISOString().slice(0, 10));
            return { day: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), agent: d?.agent ?? 0, workers: d?.workers ?? 0, voice: 0, runs: d?.runs ?? 0, automated: d && d.runs ? Math.round((d.automated / d.runs) * 100) : 0 };
          }),
        );
      })
      .catch(() => { if (active) setSeries([]); });
    return () => { active = false; };
  }, [filter, attempt]);
  useEffect(() => {

    let active = true;
    setPeriod(null);
    setError(null);
    get<Overview>(`/analytics/overview?days=${days}${filter}`).then(result => {
      if (active) setPeriod(result);
    }).catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [days, filter, attempt]);
  return { series, period, error, loading: !error && (series === null || period === null), retry: () => setAttempt((n) => n + 1) };
}

interface FeedbackSummary {
  up: number;
  down: number;
  total: number;
  satisfaction: number | null;
  reasons: { reason: string; count: number }[];
}

const REASON_LABELS: Record<string, string> = {
  inaccurate: "Wrong or inaccurate",
  incomplete: "Incomplete",
  not_helpful: "Not helpful",
  wrong_tool: "Used the wrong app",
  too_slow: "Too slow",
  other: "Something else",
};

/** How people rated Ask Medha's answers: thumbs up/down share and why answers missed. */
function AnswerQuality({ days }: { days: number }) {
  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setSummary(null);
    setFailed(false);
    get<FeedbackSummary>(`/analytics/feedback?days=${days}`)
      .then((r) => { if (active) setSummary(r); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [days, attempt]);

  const pct = summary?.satisfaction == null ? null : Math.round(summary.satisfaction * 100);
  const topReason = summary?.reasons[0]?.count ?? 0;
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Answer quality · {days} days</CardTitle>
        <p className="text-[12.5px] text-muted-foreground">How people rated Ask Medha&apos;s answers with thumbs up or down. Only totals are shown, never who rated.</p>
      </CardHeader>
      <CardContent>
        {failed ? (
          <LoadError compact message="Answer ratings couldn't be loaded." onRetry={() => setAttempt((n) => n + 1)} />
        ) : !summary ? (
          <Skeleton className="h-24 rounded-lg" />
        ) : summary.total === 0 ? (
          <p className="text-[13px] text-muted-foreground">No answers were rated in this period. People can rate any answer in Ask Medha with the thumbs under it.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div>
              <p className="text-[12px] font-medium text-muted-foreground">Satisfaction</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{pct}%</p>
              <Progress value={pct ?? 0} tone={(pct ?? 0) >= 80 ? "success" : (pct ?? 0) >= 60 ? "warning" : "danger"} className="mt-2" />
              <div className="mt-3 flex gap-4 text-[13px]">
                <span className="inline-flex items-center gap-1.5"><ThumbsUp className="size-3.5 text-success" /> <span className="tabular-nums">{summary.up.toLocaleString("en-IN")}</span> helpful</span>
                <span className="inline-flex items-center gap-1.5"><ThumbsDown className="size-3.5 text-danger" /> <span className="tabular-nums">{summary.down.toLocaleString("en-IN")}</span> not helpful</span>
              </div>
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted-foreground">Why answers missed</p>
              {summary.reasons.length === 0 ? (
                <p className="mt-2 text-[13px] text-muted-foreground">{summary.down ? "Nobody picked a reason for their thumbs down." : "No thumbs down in this period."}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {summary.reasons.map((r) => (
                    <li key={r.reason} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-[13px]">
                      <span className="truncate">{REASON_LABELS[r.reason] ?? r.reason}</span>
                      <span className="h-2 rounded-full bg-muted"><span className="block h-2 rounded-full bg-[var(--series-2)]" style={{ width: `${topReason ? Math.max(6, (r.count / topReason) * 100) : 0}%` }} /></span>
                      <span className="tabular-nums text-muted-foreground">{r.count.toLocaleString("en-IN")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const workers = useApp((s) => s.workers);
  const [range, setRange] = useState<Range>("30");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [workerId, setWorkerId] = useState<string>("all");
  const days = Number(range);
  const worker = workers.find((w) => w.id === workerId) ?? null;
  const liveUsage = useLiveUsage(days, workerId);
  const usage90 = liveUsage.series ?? [];


  const scoped = usage90;
  const data = scoped.slice(-days);
  const prev = scoped.length >= days * 2 ? scoped.slice(-days * 2, -days) : null;

  const series = allSeries
    .filter((s) => data.some((d) => d[s.key] > 0))
    .map((s) => (worker && s.key !== "agent" ? { ...s, label: worker.name } : s));

  const sum = (rows: typeof data, k: "workers" | "agent" | "voice" | "runs") => rows.reduce((a, r) => a + r[k], 0);
  const credits = (rows: typeof data) => sum(rows, "workers") + sum(rows, "agent") + sum(rows, "voice");
  const avgAuto = (rows: typeof data) => sum(rows, "runs") ? rows.reduce((a, r) => a + r.automated * r.runs, 0) / sum(rows, "runs") : 0;

  const totalCredits = credits(data);
  const totalRuns = sum(data, "runs");
  const costPerTask = totalRuns ? (totalCredits * RUPEES_PER_CREDIT) / totalRuns : 0;
  const prevCost = prev && sum(prev, "runs") ? (credits(prev) * RUPEES_PER_CREDIT) / sum(prev, "runs") : null;
  const byWorker = (liveUsage.period?.byWorker ?? [])
    .filter(w => w.succeeded > 0)
    .map(w => ({ name: w.name, hours: Number((w.succeeded * 0.2).toFixed(1)) }))
    .sort((a, b) => b.hours - a.hours);
  const hoursSaved = Number(byWorker.reduce((total, w) => total + w.hours, 0).toFixed(1));

  const teams = useMemo(() => {
    // Live: attribute Ask Medha usage to the people who ran it; Workers as one row each.
    {
      const p = liveUsage.period;
      if (!p) return [];
      const people = p.byMember.map((m) => ({ team: m.name, workers: 0, runs: m.runs, hours: Math.round((m.succeeded * 12) / 60), credits: m.credits }));
      const ws = p.byWorker.filter((w) => !worker || w.workerId === worker.id).map((w) => ({ team: `${w.name} (Worker)`, workers: 1, runs: w.runs, hours: Math.round((w.succeeded * 12) / 60), credits: w.credits }));
      return [...(worker ? [] : people), ...ws].sort((a, b) => b.credits - a.credits);
    }
    return [];
  }, [workers, days, worker, liveUsage.period, usage90]);

  const exportCsv = () => {
    const rows = data.map((d) => ({
      day: d.day,
      ...Object.fromEntries(series.map((s) => [`credits_${s.key}`, d[s.key]])),
      runs: d.runs,
      automation_rate_pct: d.automated,
    }));
    downloadCSV(`anvita-analytics-${days}d-${worker ? worker.id : "all"}.csv`, rows);
    toast.success(`Exported ${rows.length} days`);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Analytics"
        description="Work done, time saved and what it cost — by Worker, channel and team."
        actions={
          <>
            <Select value={workerId} onChange={(e) => setWorkerId(e.target.value)} className="w-52" aria-label="Filter by Worker">
              <option value="all">All Workers & chat</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { value: "7", label: "7 days" },
                { value: "30", label: "30 days" },
                { value: "90", label: "90 days" },
              ]}
            />
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download /> Export CSV
            </Button>
          </>
        }
      />

      {liveUsage.error ? (
        <LoadError className="mt-6" message={liveUsage.error} onRetry={liveUsage.retry} />
      ) : liveUsage.loading ? (
        <>
          <Skeleton className="mt-5 h-4 w-96 max-w-full" />
          <StatTilesSkeleton className="mt-6" />
          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <PanelSkeleton className="h-80 xl:col-span-2" />
            <PanelSkeleton className="h-80" />
          </div>
          <PanelSkeleton className="mt-6 h-64" />
        </>
      ) : worker && liveUsage.period?.runs === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<ChartColumn />} title={`No runs for ${worker.name} yet`} description="Analytics appear once this Worker is live and has handled work." action={<Button size="sm" variant="outline" onClick={() => setWorkerId("all")}>Show all Workers</Button>} />
        </div>
      ) : (
        <>
          {liveUsage.period && <p className="mt-5 text-sm text-muted-foreground">
            {liveUsage.period.succeeded} succeeded · {liveUsage.period.failed} failed · {liveUsage.period.reviewed} required review · Estimated savings use 12 minutes per successful Worker run.
          </p>}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Estimated hours saved" value={`${hoursSaved.toLocaleString("en-IN")} h`} hint={hoursSaved ? `≈ ₹${Math.round(hoursSaved * 500).toLocaleString("en-IN")} of team time at ₹500/h` : "Counted for each successful Worker run"} />
            <Stat label="Cost per task" value={totalRuns ? `₹${costPerTask.toFixed(2)}` : "—"} delta={totalRuns ? pctDelta(costPerTask, prevCost, true) : undefined} hint="vs ₹38 human baseline" />
            <Stat label="Automation rate" value={totalRuns ? `${avgAuto(data).toFixed(0)}%` : "—"} delta={prev && totalRuns ? { value: `${avgAuto(data) - avgAuto(prev) >= 0 ? "+" : "−"}${Math.abs(avgAuto(data) - avgAuto(prev)).toFixed(1)} pts`, positive: avgAuto(data) >= avgAuto(prev) } : undefined} hint="Successful Worker runs without approval, as a share of all runs" />
            <Stat label="Credits used" value={formatCredits(totalCredits)} delta={pctDelta(totalCredits, prev ? credits(prev) : null, true)} hint={`${totalRuns.toLocaleString("en-IN")} ${totalRuns === 1 ? "run" : "runs"} in ${days} days`} />
          </div>

          {liveUsage.period && !totalRuns && !totalCredits && !worker ? (
            <div className="mt-6">
              <EmptyState
                icon={<ChartColumn />}
                title={`No activity in the last ${days} days`}
                description="Charts for credits, automation rate, hours saved and cost per outcome fill in as people use Ask Medha and your Workers run."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button asChild size="sm">
                      <Link href="/chat">
                        <MessageSquare /> Ask Medha
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/workers/new">
                        <Sparkles /> Create a Worker
                      </Link>
                    </Button>
                  </div>
                }
              />
            </div>
          ) : (
          <>
          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Credits used per day</CardTitle>
                  <p className="text-[12.5px] text-muted-foreground">{worker ? worker.name : "Split by where the work happened"}</p>
                </div>
                <Segmented
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "chart", label: "Chart" },
                    { value: "table", label: "Table" },
                  ]}
                />
              </CardHeader>
              <CardContent>
                {view === "chart" ? (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data} margin={{ left: 0, right: 8, top: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="day" tick={axisTick} axisLine={false} tickLine={false} interval={days === 7 ? 0 : days === 30 ? 4 : 13} />
                        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} />
                        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)" }} />
                        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(value) => <span style={{ color: "var(--muted-foreground)" }}>{value}</span>} />}
                        {series.map((s, i) => (
                          <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={s.color} stroke="var(--card)" strokeWidth={days === 90 ? 0 : 2} radius={i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto scrollbar-thin">
                    <Table>
                      <THead>
                        <tr>
                          <TH>Day</TH>
                          {series.map((s) => (
                            <TH key={s.key} className="text-right">
                              {s.label}
                            </TH>
                          ))}
                          <TH className="text-right">Runs</TH>
                        </tr>
                      </THead>
                      <tbody>
                        {[...data].reverse().map((d) => (
                          <TR key={d.day}>
                            <TD>{d.day}</TD>
                            {series.map((s) => (
                              <TD key={s.key} className="text-right tabular-nums">
                                {d[s.key].toLocaleString("en-IN")}
                              </TD>
                            ))}
                            <TD className="text-right tabular-nums">{d.runs.toLocaleString("en-IN")}</TD>
                          </TR>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Automation rate</CardTitle>
                <p className="text-[12.5px] text-muted-foreground">% of tasks completed without a human</p>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ left: 0, right: 8, top: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="day" tick={axisTick} axisLine={false} tickLine={false} interval={days === 7 ? 1 : days === 30 ? 6 : 20} />
                    <YAxis tick={axisTick} axisLine={false} tickLine={false} width={36} domain={[0, 100]} unit="%" allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Automation"]} />
                    <Line type="monotone" dataKey="automated" stroke="var(--series-1)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Hours saved by Worker · {days} days</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                {byWorker.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">No hours saved in this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byWorker} layout="vertical" margin={{ left: 8, right: 32 }}>
                      <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={150} />
                      <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)" }} formatter={(v) => [`${v} h`, "Hours saved"]} />
                      <Bar dataKey="hours" fill="var(--series-1)" radius={[0, 4, 4, 0]} barSize={18} label={{ position: "right", fontSize: 11, fill: "var(--muted-foreground)" }} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Unit economics by Worker</CardTitle>
              </CardHeader>
              <Table>
                <THead>
                  <tr>
                    <TH>Worker</TH>
                    <TH className="text-right">Runs</TH>
                    <TH className="text-right">Success</TH>
                    <TH className="text-right">Credits / run</TH>
                    <TH className="text-right">Cost / outcome</TH>
                  </tr>
                </THead>
                <tbody>
                  {!liveUsage.period?.byWorker.length && (
                    <TR>
                      <TD colSpan={5} className="py-8 text-center text-muted-foreground">
                        No Worker runs in this period.
                      </TD>
                    </TR>
                  )}
                  {liveUsage.period?.byWorker.map((w) => (
                    <TR key={w.workerId}>
                      <TD className="font-medium">
                        <span className="inline-flex items-center gap-2">
                          <WorkerIcon emoji={w.emoji} color={w.color ?? workers.find((x) => x.id === w.workerId)?.color} size={20} />
                          {w.name}
                        </span>
                      </TD>
                      <TD className="text-right tabular-nums">{w.runs.toLocaleString("en-IN")}</TD>
                      <TD className="text-right tabular-nums">{w.runs ? Math.round(100 * w.succeeded / w.runs) : 0}%</TD>
                      <TD className="text-right tabular-nums">{w.runs ? (w.credits / w.runs).toFixed(1) : "—"}</TD>
                      <TD className="text-right tabular-nums">{w.succeeded ? "₹" + (w.credits * RUPEES_PER_CREDIT / w.succeeded).toFixed(2) : "—"}</TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </Card>
          </div>

          {!worker && <AnswerQuality days={days} />}

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{("By person & Worker")} · {days} days</CardTitle>
              <p className="text-[12.5px] text-muted-foreground">{("Ask Medha usage by the person who ran it, plus each Worker's runs")}</p>
            </CardHeader>
            <Table>
              <THead>
                <tr>
                  <TH>{("Person / Worker")}</TH>
                  <TH className="text-right">Members</TH>
                  <TH className="text-right">Workers</TH>
                  <TH className="text-right">Runs</TH>
                  <TH className="text-right">Hours saved</TH>
                  <TH className="text-right">Credits</TH>
                  <TH className="text-right">Cost</TH>
                </tr>
              </THead>
              <tbody>
                {!teams.length && (
                  <TR>
                    <TD colSpan={7} className="py-8 text-center text-muted-foreground">
                      No usage in this period.
                    </TD>
                  </TR>
                )}
                {teams.map((t) => (
                  <TR key={t.team}>
                    <TD className="font-medium">{t.team}</TD>
                    <TD className="text-right tabular-nums">{t.workers ? "—" : 1}</TD>
                    <TD className="text-right tabular-nums">{t.workers}</TD>
                    <TD className="text-right tabular-nums">{t.runs.toLocaleString("en-IN")}</TD>
                    <TD className="text-right tabular-nums">{t.hours.toLocaleString("en-IN")} h</TD>
                    <TD className="text-right tabular-nums">{formatCredits(t.credits)}</TD>
                    <TD className="text-right tabular-nums">₹{Math.round(t.credits * RUPEES_PER_CREDIT).toLocaleString("en-IN")}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </Card>
          </>
          )}
        </>
      )}
    </PageContainer>
  );
}
