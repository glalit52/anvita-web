"use client";
import { IndianRupee, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useApp, useSetting } from "@/lib/store";
import { RUPEES_PER_CREDIT } from "@/components/chat/credit-receipt";
import type { Worker } from "@/lib/types";
import { cn } from "@/lib/utils";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Business value of a Worker: time saved × loaded hourly cost, plus a value per resolved outcome, against credit spend. */
export function RoiCard({ worker, automation }: { worker: Worker; automation: number }) {
  const [rate, setRate] = useSetting(`roi.${worker.id}.hourly`, 600);
  const [perOutcome, setPerOutcome] = useSetting(`roi.${worker.id}.outcome`, 0);
  const resolved = Math.round((worker.runs30d * automation) / 100);
  const labour = worker.hoursSaved30d * rate;
  const outcomeValue = resolved * perOutcome;
  const value = labour + outcomeValue;
  const cost = worker.runs30d * worker.avgCredits * RUPEES_PER_CREDIT;
  const roi = cost > 0 ? value / cost : 0;
  const save = (key: "hourly" | "outcome", v: number) => {
    (key === "hourly" ? setRate : setPerOutcome)(v);
    useApp.getState().log("worker.roi.updated", `${worker.name}: ${key} = ₹${v}`);
  };

  return (
    <Card data-testid="worker-roi">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="size-4 text-success" /> Business value · 30 days
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-[1fr_auto]">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Value created", inr(value), "text-success"],
            ["Credit cost", inr(cost), ""],
            ["Net", inr(value - cost), value - cost >= 0 ? "text-success" : "text-danger"],
            ["Return", cost > 0 ? `${roi >= 10 ? Math.round(roi) : roi.toFixed(1)}×` : "—", ""],
          ].map(([k, v, tone]) => (
            <div key={k} className="rounded-xl bg-subtle p-3">
              <p className="text-[12px] text-muted-foreground">{k}</p>
              <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", tone)}>{v}</p>
            </div>
          ))}
          <p className="col-span-full text-[12px] text-muted-foreground">
            {worker.hoursSaved30d} h saved × {inr(rate)}/h = {inr(labour)}
            {perOutcome > 0 && ` · ${resolved.toLocaleString("en-IN")} resolved × ${inr(perOutcome)} = ${inr(outcomeValue)}`}
            {` · ${worker.runs30d.toLocaleString("en-IN")} runs × ${worker.avgCredits} credits × ₹${RUPEES_PER_CREDIT}`}
          </p>
        </div>
        <div className="grid min-w-52 gap-3 text-[12.5px]">
          <div className="grid gap-1">
            <Label htmlFor={`roi-rate-${worker.id}`}>Loaded cost of an hour of staff time</Label>
            <div className="relative">
              <IndianRupee className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input id={`roi-rate-${worker.id}`} type="number" min={0} className="pl-7" value={rate} onChange={(e) => save("hourly", Math.max(0, Number(e.target.value) || 0))} />
            </div>
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`roi-outcome-${worker.id}`}>Value of each resolved outcome (optional)</Label>
            <div className="relative">
              <IndianRupee className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input id={`roi-outcome-${worker.id}`} type="number" min={0} className="pl-7" value={perOutcome} onChange={(e) => save("outcome", Math.max(0, Number(e.target.value) || 0))} placeholder="e.g. 250 per lead qualified" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
