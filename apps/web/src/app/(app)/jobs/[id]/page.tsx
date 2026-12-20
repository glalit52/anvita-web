"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, Check, CircleDashed, Coins, Flag, MessageSquareReply, Pause, Play, RefreshCw, ShieldCheck, Sparkles, Target, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/misc";
import { confirm } from "@/components/ui/confirm";
import { LogoMark } from "@/components/brand/logo";
import { AppStack } from "@/components/brand/app-logo";
import { JobStatusBadge, deadlineLabel, relTime } from "@/components/jobs/meta";
import { cadenceLabel, channelLabel, daysLeft, limitsSentence, progress, useJobs, useJobsHydration } from "@/lib/jobs";
import { cn, formatCredits } from "@/lib/utils";

export default function JobPage() {
  useJobsHydration();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const job = useJobs((s) => s.jobs.find((j) => j.id === id));
  const { update, advance, answer, remove } = useJobs.getState();
  const [mounted, setMounted] = useState(false);
  const [reply, setReply] = useState("");
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;
  if (!job)
    return (
      <div className="p-10">
        <EmptyState icon={<Target />} title="Job not found" description="It may have been deleted." action={<Button asChild size="sm"><Link href="/jobs">Back to Jobs</Link></Button>} />
      </div>
    );

  const p = progress(job);
  const left = daysLeft(job);
  const spendPct = Math.min(100, (job.spent / job.budget) * 100);
  const pendingDecision = [...job.updates].reverse().find((u) => u.kind === "decision" && !u.answered);
  const finished = job.status === "done" || job.status === "cancelled";

  const sendReply = () => {
    if (!reply.trim()) return;
    if (pendingDecision) answer(job.id, pendingDecision.id, reply.trim());
    else update(job.id, { updates: [...job.updates, { id: crypto.randomUUID(), at: new Date().toISOString(), kind: "answer", text: `You: ${reply.trim()}` }] });
    setReply("");
    toast("Sent to Medha");
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">
      <Link href="/jobs" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Jobs
      </Link>
      <div className="mt-3 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-semibold tracking-tight">{job.title}</h1>
            <JobStatusBadge status={job.status} />
          </div>
          <p className="mt-1 max-w-3xl text-[13.5px] text-muted-foreground">{job.goal}</p>
        </div>
        {!finished && (
          <div className="flex flex-wrap gap-2">
            {job.status === "paused" ? (
              <Button variant="outline" size="sm" onClick={() => { update(job.id, { status: "running" }); toast("Job resumed"); }}>
                <Play /> Resume
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => { update(job.id, { status: "paused" }); toast("Job paused — Medha won't do any more work until you resume"); }}>
                <Pause /> Pause
              </Button>
            )}
            <Button variant="outline" size="sm" disabled={job.status !== "running"} onClick={() => advance(job.id)}>
              <RefreshCw /> Ask for an update
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-danger hover:bg-danger-soft"
              onClick={async () => {
                if (await confirm({ title: "Cancel this Job?", description: "Medha stops working on it. Work already done and files stay available.", confirmLabel: "Cancel Job", danger: true })) {
                  update(job.id, { status: "cancelled" });
                  toast("Job cancelled");
                }
              }}
            >
              <X /> Cancel
            </Button>
          </div>
        )}
        {finished && (
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              if (await confirm({ title: "Delete this Job?", description: "Removes it from the list.", confirmLabel: "Delete", danger: true })) {
                remove(job.id);
                router.push("/jobs");
              }
            }}
          >
            Delete
          </Button>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader>
            <CardTitle>Updates from Medha</CardTitle>
            <p className="text-[12.5px] text-muted-foreground">
              {cadenceLabel(job.cadence)} check-ins on {channelLabel(job.channel)} — also shown here.
            </p>
          </CardHeader>
          <CardContent>
            <ol className="relative flex flex-col gap-5 border-l border-border pl-6">
              {job.updates.map((u) => (
                <li key={u.id} className="relative" data-testid={`update-${u.kind}`}>
                  <span className={cn("absolute -left-[35px] top-0 flex size-[22px] items-center justify-center rounded-full ring-4 ring-card", u.kind === "decision" && !u.answered ? "bg-saffron text-white" : u.kind === "answer" ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary")}>
                    {u.kind === "decision" ? <Flag className="size-3" /> : u.kind === "milestone" ? <Check className="size-3" /> : u.kind === "answer" ? <MessageSquareReply className="size-3" /> : <Sparkles className="size-3" />}
                  </span>
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    {u.kind !== "answer" && <LogoMark size={16} />}
                    <span className="font-medium text-foreground">{u.kind === "answer" ? "You" : "Medha"}</span>
                    <span>{relTime(u.at)}</span>
                    {u.credits ? <span className="ml-auto tabular-nums">{formatCredits(u.credits)} credits</span> : null}
                  </div>
                  <p className="mt-1 text-[13.5px] leading-relaxed">{u.text}</p>
                  {u.kind === "decision" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {u.answered ? (
                        <Badge variant="success">
                          <Check /> You chose: {u.answered}
                        </Badge>
                      ) : (
                        u.options?.map((o) => (
                          <Button key={o} size="sm" variant={o.startsWith("Approve") ? "default" : "outline"} onClick={() => answer(job.id, u.id, o)}>
                            {o}
                          </Button>
                        ))
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {!finished && (
              <form
                className="mt-6 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendReply();
                }}
              >
                <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder={pendingDecision ? "Or type your own answer…" : "Add guidance or change the plan…"} aria-label="Reply to Medha" />
                <Button type="submit" disabled={!reply.trim()}>
                  Send
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-4">
            <div className="grid gap-3 text-[12.5px]">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium tabular-nums">{p.pct}%</span>
                </div>
                <Progress value={p.pct} tone={job.status === "done" ? "success" : "primary"} />
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Coins className="size-3.5" /> Budget
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatCredits(job.spent)} / {formatCredits(job.budget)}
                  </span>
                </div>
                <Progress value={spendPct} tone={spendPct > 90 ? "danger" : spendPct > 75 ? "warning" : "primary"} />
                {!finished && (
                  <button type="button" className="mt-1.5 text-[12px] font-medium text-primary hover:underline cursor-pointer" onClick={() => { update(job.id, { budget: job.budget + 10000 }); toast("Budget raised by 10,000 credits"); }}>
                    Raise budget by 10,000
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <CalendarClock className="size-3.5" /> Deadline
                </span>
                <span className="font-medium">
                  {new Date(job.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {finished ? job.status : deadlineLabel(left)}
                </span>
              </div>
              {!finished && (
                <button type="button" className="text-left text-[12px] font-medium text-primary hover:underline cursor-pointer" onClick={() => { update(job.id, { deadline: new Date(new Date(job.deadline).getTime() + 7 * 86400000).toISOString() }); toast("Deadline extended by a week"); }}>
                  Extend deadline by a week
                </button>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Apps</span>
                <AppStack apps={job.apps} size={18} max={6} />
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="grid gap-2 text-[13px]">
                {job.milestones.map((m) => (
                  <li key={m.id} className="flex items-start gap-2">
                    {m.done ? <Check className="mt-0.5 size-4 shrink-0 text-success" /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" />}
                    <span className={cn(m.done && "text-muted-foreground line-through decoration-muted-foreground/40")}>{m.title}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
          <Card className="p-4 text-[12.5px]">
            <p className="flex items-center gap-1.5 font-medium">
              <ShieldCheck className="size-4 text-primary" /> Limits
            </p>
            <p className="mt-1 text-muted-foreground">Medha asks before {limitsSentence(job.limits)}. Workspace approval policies also apply.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
