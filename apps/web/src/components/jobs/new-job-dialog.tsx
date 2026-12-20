"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Target } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { guessApps } from "@/components/workers/factory";
import { newJob, planFor, useJobs, type Cadence, type Job } from "@/lib/jobs";
import { formatCredits } from "@/lib/utils";

const EXAMPLES = [
  "Find 30 qualified dealers for our new snack range in Gujarat and book 5 intro calls by month end.",
  "Get GST ITC mismatches under ₹50,000 before the year-end close by chasing vendors.",
  "Hire a Brand Manager: screen applicants, run pre-screens and line up 5 final interviews.",
];

function inDays(d: number) {
  return new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
}

export function NewJobDialog({ open, onOpenChange, initialGoal = "" }: { open: boolean; onOpenChange: (o: boolean) => void; initialGoal?: string }) {
  const add = useJobs((s) => s.add);
  const router = useRouter();
  const [goal, setGoal] = useState(initialGoal);
  const [deadline, setDeadline] = useState(inDays(14));
  const [budget, setBudget] = useState(20000);
  const [cadence, setCadence] = useState<Cadence>("daily");
  const [channel, setChannel] = useState<Job["channel"]>("slack");
  const [limits, setLimits] = useState({ askBeforeSpending: true, askBeforeExternal: true, askBeforeIrreversible: true });
  const plan = goal.trim().length > 12 ? planFor(goal) : [];
  const valid = goal.trim().length > 12 && budget >= 1000 && deadline >= inDays(1);

  const create = () => {
    const job = newJob({ goal: goal.trim(), deadline: new Date(deadline + "T18:00:00").toISOString(), budget, cadence, channel, limits, apps: guessApps(goal) });
    add(job);
    toast.success("Job started — Medha will check in as agreed");
    onOpenChange(false);
    router.push(`/jobs/${job.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="flex items-center gap-2">
          <Target className="size-5 text-primary" /> New Job
        </DialogTitle>
        <DialogDescription className="mt-1">Give Medha a goal, a deadline and a budget. It works on it for days, checks in, and stops to ask before anything you reserve for people.</DialogDescription>
        <div className="mt-5 grid max-h-[60vh] gap-4 overflow-y-auto pr-1 scrollbar-thin">
          <div className="grid gap-1.5">
            <Label htmlFor="job-goal">Goal</Label>
            <Textarea id="job-goal" rows={3} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="What outcome do you want, by when, and how will you know it's done?" />
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => setGoal(ex)} className="rounded-full border border-border bg-subtle px-2.5 py-1 text-left text-[11.5px] text-muted-foreground hover:text-foreground cursor-pointer">
                  {ex.slice(0, 60)}…
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="job-deadline">Deadline</Label>
              <Input id="job-deadline" type="date" min={inDays(1)} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="job-budget">Credit budget</Label>
              <Input id="job-budget" type="number" min={1000} step={1000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
              <p className="text-[11.5px] text-muted-foreground">Medha stops and asks when it reaches {formatCredits(budget)} credits.</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="job-cadence">Check-ins</Label>
              <Select id="job-cadence" value={cadence} onChange={(e) => setCadence(e.target.value as Cadence)}>
                <option value="daily">Daily</option>
                <option value="every_2_days">Every 2 days</option>
                <option value="weekly">Weekly</option>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="job-channel">Check in on</Label>
              <Select id="job-channel" value={channel} onChange={(e) => setChannel(e.target.value as Job["channel"])}>
                <option value="slack">Slack</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
              </Select>
            </div>
          </div>
          <div className="grid gap-2 rounded-xl border border-border p-3.5">
            <p className="text-[13px] font-medium">Medha must ask before…</p>
            {[
              ["askBeforeSpending", "Spending money (payments, ads, purchases)"],
              ["askBeforeExternal", "Messaging anyone outside the company"],
              ["askBeforeIrreversible", "Anything that can't be undone (deleting, filing, publishing)"],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center justify-between gap-4 text-[13px]">
                {label}
                <Switch checked={limits[k as keyof typeof limits]} onCheckedChange={(v) => setLimits({ ...limits, [k]: v })} aria-label={label} />
              </label>
            ))}
            <p className="text-[11.5px] text-muted-foreground">Workspace policies still apply on top of these.</p>
          </div>
          {plan.length > 0 && (
            <div className="rounded-xl bg-subtle p-3.5 text-[12.5px]">
              <p className="mb-1.5 font-medium">Medha's draft plan</p>
              <ol className="grid gap-1">
                {plan.map((p, i) => (
                  <li key={p} className="flex gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary-soft-foreground">{i + 1}</span>
                    {p}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={create} disabled={!valid}>
            Start Job
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
