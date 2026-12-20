"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarClock, Coins, Plus, Target } from "lucide-react";
import { PageContainer } from "@/components/shell/app-shell";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Segmented } from "@/components/ui/tabs";
import { AppStack } from "@/components/brand/app-logo";
import { JobStatusBadge, deadlineLabel, relTime } from "@/components/jobs/meta";
import { NewJobDialog } from "@/components/jobs/new-job-dialog";
import { daysLeft, progress, useJobs, useJobsHydration } from "@/lib/jobs";
import { isLive } from "@/lib/api";
import { formatCredits } from "@/lib/utils";

export default function JobsPage() {
  useJobsHydration();
  const jobs = useJobs((s) => s.jobs);
  const [mounted, setMounted] = useState(false);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<"active" | "done" | "all">("active");
  useEffect(() => setMounted(true), []);
  const live = isLive();

  const list = jobs.filter((j) => (filter === "all" ? true : filter === "done" ? j.status === "done" || j.status === "cancelled" : j.status !== "done" && j.status !== "cancelled"));
  const needYou = jobs.filter((j) => j.status === "needs_input").length;

  return (
    <PageContainer>
      <PageHeader
        title="Jobs"
        description="Goals Medha works on for days or weeks — with a deadline, a budget and limits. It checks in and asks before anything you reserve for people."
        actions={
          <Button onClick={() => setCreating(true)} disabled={live}>
            <Plus /> New Job
          </Button>
        }
      />
      {live ? (
        <div className="mt-6">
          <EmptyState icon={<Target />} title="Jobs need the backend" description="Long-running Jobs aren't available on this server yet. They work in demo mode; the endpoints the backend needs are listed in docs/backend-requests.md." />
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-3">
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: "active", label: `Active (${jobs.filter((j) => j.status !== "done" && j.status !== "cancelled").length})` },
                { value: "done", label: "Finished" },
                { value: "all", label: "All" },
              ]}
            />
            {needYou > 0 && <span className="text-[12.5px] font-medium text-saffron">{needYou} waiting for your decision</span>}
          </div>
          {mounted && list.length === 0 && (
            <div className="mt-5">
              <EmptyState icon={<Target />} title="No jobs here" description="Start a Job for anything that takes days: a lead-generation push, a clean-up before close, a launch." action={<Button size="sm" onClick={() => setCreating(true)}>New Job</Button>} />
            </div>
          )}
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {mounted &&
              list.map((j) => {
                const p = progress(j);
                const left = daysLeft(j);
                const last = j.updates[j.updates.length - 1];
                const spendPct = Math.min(100, (j.spent / j.budget) * 100);
                return (
                  <Link key={j.id} href={`/jobs/${j.id}`} data-testid={`job-${j.id}`} className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-pop">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[15px] font-semibold leading-snug">{j.title}</p>
                      <JobStatusBadge status={j.status} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12.5px] text-muted-foreground">{j.goal}</p>
                    <div className="mt-4 grid gap-2.5 text-[12px]">
                      <div>
                        <div className="mb-1 flex justify-between">
                          <span className="text-muted-foreground">Progress</span>
                          <span className="font-medium tabular-nums">
                            {p.done}/{p.total} milestones
                          </span>
                        </div>
                        <Progress value={p.pct} tone={j.status === "done" ? "success" : "primary"} />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between">
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Coins className="size-3" /> Budget
                          </span>
                          <span className="font-medium tabular-nums">
                            {formatCredits(j.spent)} / {formatCredits(j.budget)}
                          </span>
                        </div>
                        <Progress value={spendPct} tone={spendPct > 90 ? "danger" : spendPct > 75 ? "warning" : "primary"} />
                      </div>
                    </div>
                    {last && <p className="mt-4 line-clamp-2 rounded-lg bg-subtle px-3 py-2 text-[12px] text-muted-foreground">{last.text}</p>}
                    <div className="mt-auto flex items-center justify-between pt-4 text-[12px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarClock className="size-3.5" /> {j.status === "done" ? "Finished" : deadlineLabel(left)}
                        {last && ` · updated ${relTime(last.at)}`}
                      </span>
                      <AppStack apps={j.apps} size={18} />
                    </div>
                  </Link>
                );
              })}
          </div>
        </>
      )}
      <NewJobDialog open={creating} onOpenChange={setCreating} />
    </PageContainer>
  );
}
