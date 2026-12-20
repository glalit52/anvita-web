"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, Play, Plus, Target, Trash2, Workflow } from "lucide-react";
import { PageContainer } from "@/components/shell/app-shell";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { confirm } from "@/components/ui/confirm";
import { isLive } from "@/lib/api";
import { useApp } from "@/lib/store";
import { runAgent } from "@/lib/simulate";
import { useJobs, useJobsHydration } from "@/lib/jobs";
import { nextRun, parseTrigger, repeatLabel, useSchedules, useSchedulesHydration, type Repeat, type Schedule } from "@/lib/schedules";
import { cn } from "@/lib/utils";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const deliverLabel = { web: "Anvita", slack: "Slack", whatsapp: "WhatsApp", email: "Email" } as const;
const fmt = (d: Date) => d.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

interface Upcoming {
  at: Date;
  title: string;
  kind: "task" | "worker" | "job";
  href?: string;
}

export default function SchedulesPage() {
  useSchedulesHydration();
  useJobsHydration();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const live = isLive();
  const schedules = useSchedules((s) => s.schedules);
  const { update, remove, markRun } = useSchedules.getState();
  const workers = useApp((s) => s.workers);
  const jobs = useJobs((s) => s.jobs);
  const createThread = useApp((s) => s.createThread);
  const [open, setOpen] = useState(false);

  const timedWorkers = useMemo(() => workers.map((w) => ({ w, p: parseTrigger(w.trigger) })).filter((x) => x.p), [workers]);
  const activeJobs = live ? [] : jobs.filter((j) => j.status === "running");

  const upcoming = useMemo<Upcoming[]>(() => {
    if (!mounted) return [];
    const now = new Date();
    const horizon = now.getTime() + 7 * 864e5;
    const out: Upcoming[] = [];
    const expand = (p: Parameters<typeof nextRun>[0], push: (d: Date) => void) => {
      let d = nextRun(p, now);
      for (let i = 0; i < 10 && d.getTime() <= horizon; i++) {
        push(d);
        d = nextRun(p, d);
      }
    };
    if (!live) for (const s of schedules.filter((x) => x.enabled)) expand(s, (d) => out.push({ at: d, title: s.prompt, kind: "task" }));
    for (const { w, p } of timedWorkers) if (w.status === "live" || w.status === "canary") expand(p!, (d) => out.push({ at: d, title: w.name, kind: "worker", href: `/workers/${w.id}` }));
    for (const j of activeJobs) {
      const step = { daily: 1, every_2_days: 2, weekly: 7 }[j.cadence] * 864e5;
      const last = Math.max(...j.updates.map((u) => new Date(u.at).getTime()));
      // Check-ins go out at 10:00 on the cadence's days.
      const first = new Date(last + step);
      first.setHours(10, 0, 0, 0);
      let t = first.getTime();
      while (t < now.getTime()) t += step;
      for (; t <= horizon; t += step) out.push({ at: new Date(t), title: `Check-in: ${j.title}`, kind: "job", href: `/jobs/${j.id}` });
    }
    return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 14);
  }, [mounted, live, schedules, timedWorkers, activeJobs]);

  const runNow = (s: Schedule) => {
    const tid = createThread(s.prompt.length > 48 ? s.prompt.slice(0, 46) + "…" : s.prompt);
    markRun(s.id, tid);
    useApp.getState().log("schedule.run_now", s.prompt.slice(0, 60));
    void runAgent(tid, s.prompt);
    router.push(`/chat/${tid}`);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Schedules"
        description="Everything Medha does on a timer — your scheduled tasks, Workers on a schedule and Job check-ins."
        actions={
          <Button onClick={() => setOpen(true)} disabled={live}>
            <Plus /> New scheduled task
          </Button>
        }
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Your scheduled tasks</CardTitle>
              <p className="text-[12.5px] text-muted-foreground">Medha runs the prompt on schedule and sends you the result. Use a Worker instead when it needs fixed steps, approvals or evals.</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {live ? (
                <p className="text-[13px] text-muted-foreground">Scheduled tasks need the backend — coming soon. Workers with a time trigger already run on schedule (listed below).</p>
              ) : !mounted ? null : schedules.length === 0 ? (
                <EmptyState icon={<CalendarClock />} title="No scheduled tasks" description="e.g. “Every weekday at 8:30, send me cash in bank and overdue receivables.”" />
              ) : (
                schedules.map((s) => (
                  <div key={s.id} className={cn("flex flex-wrap items-start gap-3 rounded-xl border border-border p-3", !s.enabled && "opacity-70")} data-testid="schedule-row">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium">{s.prompt}</p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {repeatLabel(s)} · to {deliverLabel[s.deliver]} · by {s.createdBy}
                        {s.enabled && ` · next ${fmt(nextRun(s))}`}
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {s.runs} run{s.runs === 1 ? "" : "s"}
                        {s.lastThreadId ? (
                          <>
                            {" · "}
                            <Link href={`/chat/${s.lastThreadId}`} className="text-primary hover:underline">
                              last result
                            </Link>
                          </>
                        ) : s.lastRun ? ` · last ${new Date(s.lastRun).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => runNow(s)} aria-label={`Run now: ${s.prompt.slice(0, 40)}`}>
                        <Play /> Run now
                      </Button>
                      <Switch
                        checked={s.enabled}
                        aria-label={`${s.enabled ? "Pause" : "Resume"} schedule`}
                        onCheckedChange={(v) => {
                          update(s.id, { enabled: v });
                          useApp.getState().log(v ? "schedule.resumed" : "schedule.paused", s.prompt.slice(0, 60));
                          toast.success(v ? "Schedule resumed" : "Schedule paused");
                        }}
                      />
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="hover:text-danger"
                        aria-label="Delete schedule"
                        onClick={async () => {
                          if (await confirm({ title: "Delete this scheduled task?", description: s.prompt, confirmLabel: "Delete", danger: true })) {
                            remove(s.id);
                            useApp.getState().log("schedule.deleted", s.prompt.slice(0, 60));
                            toast("Scheduled task deleted");
                          }
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AI Workers on a schedule</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              {timedWorkers.length === 0 && <p className="text-[13px] text-muted-foreground">No Workers have a time-based trigger.</p>}
              {timedWorkers.map(({ w, p }) => (
                <Link key={w.id} href={`/workers/${w.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                  <span className="text-lg">{w.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{w.name}</span>
                    <span className="block truncate text-[12px] text-muted-foreground">{repeatLabel(p!)} · {w.trigger}</span>
                  </span>
                  <Badge variant={w.status === "live" ? "success" : w.status === "paused" ? "warning" : "outline"} className="capitalize">
                    {w.status}
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Next 7 days</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-0.5" data-testid="upcoming">
            {mounted && upcoming.length === 0 && <p className="text-[13px] text-muted-foreground">Nothing scheduled this week.</p>}
            {upcoming.map((u, i) => {
              const Icon = u.kind === "task" ? CalendarClock : u.kind === "worker" ? Workflow : Target;
              const showDay = i === 0 || upcoming[i - 1].at.toDateString() !== u.at.toDateString();
              const body = (
                <span className="flex items-start gap-2 rounded-lg px-1.5 py-1 text-[12.5px] hover:bg-muted">
                  <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{u.at.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}</span>
                  <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <span className="line-clamp-2 min-w-0">{u.title}</span>
                </span>
              );
              return (
                <div key={i}>
                  {showDay && <p className="mt-2 px-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground first:mt-0">{u.at.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</p>}
                  {u.href ? <Link href={u.href}>{body}</Link> : body}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <NewScheduleDialog open={open} onOpenChange={setOpen} />
    </PageContainer>
  );
}

function NewScheduleDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const me = useApp((s) => s.profile.name);
  const [prompt, setPrompt] = useState("");
  const [repeat, setRepeat] = useState<Repeat>("weekdays");
  const [weekday, setWeekday] = useState(1);
  const [monthday, setMonthday] = useState(1);
  const [time, setTime] = useState("09:00");
  const [deliver, setDeliver] = useState<Schedule["deliver"]>("web");
  const preview = { repeat, weekday, monthday, time };

  const save = () => {
    useSchedules.getState().add({ prompt: prompt.trim(), repeat, weekday, monthday, time, deliver, createdBy: me });
    useApp.getState().log("schedule.created", `${repeatLabel(preview)} · ${prompt.trim().slice(0, 60)}`);
    toast.success(`Scheduled — first run ${fmt(nextRun(preview))}`);
    setPrompt("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogTitle className="flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" /> New scheduled task
        </DialogTitle>
        <DialogDescription className="mt-1">Medha runs this prompt on schedule, with the same approvals and limits as when you ask in chat.</DialogDescription>
        <div className="mt-4 grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="sch-prompt">What should Medha do?</Label>
            <Textarea id="sch-prompt" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. Send me yesterday's sales by channel and any orders stuck in dispatch" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="sch-repeat">Repeat</Label>
              <Select id="sch-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </div>
            {repeat === "weekly" && (
              <div className="grid gap-1.5">
                <Label htmlFor="sch-day">Day</Label>
                <Select id="sch-day" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                  {DAYS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            {repeat === "monthly" && (
              <div className="grid gap-1.5">
                <Label htmlFor="sch-mday">Day of month</Label>
                <Select id="sch-mday" value={monthday} onChange={(e) => setMonthday(Number(e.target.value))}>
                  {Array.from({ length: 28 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="sch-time">Time (IST)</Label>
              <Input id="sch-time" type="time" value={time} onChange={(e) => setTime(e.target.value || "09:00")} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sch-deliver">Send the result to</Label>
              <Select id="sch-deliver" value={deliver} onChange={(e) => setDeliver(e.target.value as Schedule["deliver"])}>
                <option value="web">Anvita (a new chat)</option>
                <option value="slack">Slack DM</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
              </Select>
            </div>
          </div>
          <p className="rounded-lg bg-subtle px-3 py-2 text-[12.5px] text-muted-foreground">
            {repeatLabel(preview)} · first run {fmt(nextRun(preview))}
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={prompt.trim().length < 8} onClick={save}>
            Schedule it
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
