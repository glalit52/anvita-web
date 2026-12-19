"use client";
import { Brain, Code2, Coins, Wrench } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AppLogo } from "@/components/brand/app-logo";
import type { ChatMessage, RunStep } from "@/lib/types";
import { formatCredits } from "@/lib/utils";

export const RUPEES_PER_CREDIT = 0.045;

interface Line {
  key: string;
  label: string;
  credits: number;
  icon: React.ReactNode;
}

/** Breaks a finished answer's cost down by step, so people see what each task cost. */
export function creditLines(message: ChatMessage): { lines: Line[]; total: number; estimate?: number } | null {
  const steps: RunStep[] = message.blocks.flatMap((b) => (b.type === "steps" ? b.steps : []));
  const plan = message.blocks.find((b) => b.type === "plan");
  const stepTotal = steps.reduce((a, s) => a + (s.credits ?? 0), 0);
  const actual = plan && plan.type === "plan" ? plan.actual : undefined;
  const total = Math.max(actual ?? stepTotal, stepTotal);
  if (!total) return null;
  const lines: Line[] = steps
    .filter((s) => s.credits)
    .map((s) => ({
      key: s.id,
      label: s.label,
      credits: s.credits!,
      icon: s.appId && s.kind === "tool" ? <AppLogo appId={s.appId} size={16} /> : s.kind === "code" ? <Code2 className="size-3.5 text-muted-foreground" /> : s.kind === "llm" ? <Brain className="size-3.5 text-muted-foreground" /> : <Wrench className="size-3.5 text-muted-foreground" />,
    }));
  const reasoning = total - stepTotal;
  if (reasoning > 0) lines.push({ key: "reasoning", label: "Medha's planning and writing (model)", credits: reasoning, icon: <Brain className="size-3.5 text-muted-foreground" /> });
  return { lines, total, estimate: plan && plan.type === "plan" ? plan.estimate : undefined };
}

export function CreditReceipt({ message }: { message: ChatMessage }) {
  const r = creditLines(message);
  if (!r) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Cost of this task" title="Cost of this task" className="ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] tabular-nums hover:bg-muted hover:text-foreground cursor-pointer">
          <Coins className="size-3.5" /> {formatCredits(r.total)}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="border-b border-border px-4 py-3">
          <p className="text-[13px] font-semibold">Cost of this task</p>
          <p className="text-[11.5px] text-muted-foreground">Credits used by each step. 1 credit ≈ ₹{RUPEES_PER_CREDIT}.</p>
        </div>
        <ul className="max-h-64 overflow-y-auto px-2 py-2 scrollbar-thin">
          {r.lines.map((l) => (
            <li key={l.key} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[12.5px]">
              <span className="flex w-4 justify-center">{l.icon}</span>
              <span className="min-w-0 flex-1 truncate">{l.label}</span>
              <span className="tabular-nums text-muted-foreground">{formatCredits(l.credits)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-[12.5px]">
          <span className="font-medium">Total</span>
          <span className="tabular-nums">
            <b>{formatCredits(r.total)}</b> credits · ₹{(r.total * RUPEES_PER_CREDIT).toFixed(2)}
          </span>
        </div>
        {r.estimate !== undefined && (
          <p className="px-4 pb-3 text-[11.5px] text-muted-foreground">
            Estimated before starting: {formatCredits(r.estimate)} credits ({r.total <= r.estimate ? "came in under" : `${Math.round(((r.total - r.estimate) / r.estimate) * 100)}% over`} the estimate).
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
