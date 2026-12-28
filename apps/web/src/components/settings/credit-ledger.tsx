"use client";
import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Download } from "lucide-react";
import { get } from "@/lib/api";
import { downloadCSV } from "@/lib/download";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Segmented } from "@/components/ui/tabs";
import { ListSkeleton, LoadError } from "@/components/ui/skeleton";
import { cn, formatCredits } from "@/lib/utils";

export interface LedgerEntry {
  id: number;
  delta: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  createdAt: string;
}

const REASONS: Record<string, string> = {
  signup: "Trial credits",
  plan_grant: "Plan credits",
  topup: "Top-up",
  adjustment: "Adjustment",
  refund: "Refund",
  usage: "Usage",
};

export const reasonLabel = (reason: string) => REASONS[reason] ?? reason.replaceAll("_", " ");

function refLabel(e: LedgerEntry) {
  if (!e.refType) return null;
  const kind = e.refType === "run" ? "Run" : e.refType === "thread" ? "Conversation" : e.refType;
  return e.refId ? `${kind} ${e.refId}` : kind;
}

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Filter = "all" | "in" | "out";

/** Every credit added to or taken from the workspace, newest first (GET /billing/ledger). */
export function CreditLedger() {
  const [rows, setRows] = useState<LedgerEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(15);

  useEffect(() => {
    let alive = true;
    get<{ data: LedgerEntry[] }>("/billing/ledger?limit=500").then(
      (r) => alive && (setRows(r.data), setError(null)),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [attempt]);

  if (rows === null && error) return <LoadError compact message={error} onRetry={() => (setError(null), setAttempt((n) => n + 1))} />;

  const filtered = (rows ?? []).filter((e) => filter === "all" || (filter === "in" ? e.delta > 0 : e.delta < 0));
  const added = (rows ?? []).filter((e) => e.delta > 0).reduce((s, e) => s + e.delta, 0);
  const used = (rows ?? []).filter((e) => e.delta < 0).reduce((s, e) => s - e.delta, 0);

  return (
    <Card data-testid="credit-ledger">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
        <Segmented
          value={filter}
          onChange={(v) => (setFilter(v), setLimit(15))}
          options={[
            { value: "all", label: "All" },
            { value: "in", label: "Added" },
            { value: "out", label: "Used" },
          ]}
        />
        {rows && (
          <span className="text-[12px] text-muted-foreground tabular-nums">
            +{formatCredits(added)} added{used > 0 && ` · −${formatCredits(used)} used`}
          </span>
        )}
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          disabled={!filtered.length}
          onClick={() =>
            downloadCSV(
              `anvita-credit-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
              filtered.map((e) => ({ time: e.createdAt, credits: e.delta, reason: reasonLabel(e.reason), reference: refLabel(e) ?? "" })),
              ["time", "credits", "reason", "reference"],
            )
          }
        >
          <Download /> Export CSV
        </Button>
      </div>
      <div className="divide-y divide-border">
        {rows === null && <ListSkeleton className="p-3" rows={4} dense label="Loading credit ledger…" />}
        {rows !== null && filtered.length === 0 && (
          <p className="px-5 py-4 text-[13px] text-muted-foreground">{rows.length ? "No entries of this kind." : "No credit movements yet."}</p>
        )}
        {filtered.slice(0, limit).map((e) => {
          const incoming = e.delta > 0;
          const Icon = incoming ? ArrowUpRight : ArrowDownRight;
          return (
            <div key={e.id} data-testid="ledger-row" className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-[13px]">
              <span className={cn("flex size-7 items-center justify-center rounded-lg", incoming ? "bg-success-soft text-success" : "bg-muted text-muted-foreground")}>
                <Icon className="size-3.5" />
              </span>
              <Badge variant={incoming ? "success" : "outline"}>{reasonLabel(e.reason)}</Badge>
              <span className="hidden min-w-0 flex-1 truncate font-mono text-[11.5px] text-muted-foreground sm:block">{refLabel(e)}</span>
              <span className="whitespace-nowrap text-[12px] text-muted-foreground">{when(e.createdAt)}</span>
              <span className={cn("ml-auto w-24 text-right font-medium tabular-nums", incoming && "text-success")}>
                {incoming ? "+" : "−"}
                {formatCredits(Math.abs(e.delta))}
              </span>
            </div>
          );
        })}
      </div>
      {filtered.length > limit && (
        <div className="border-t border-border p-2 text-center">
          <Button variant="ghost" size="sm" onClick={() => setLimit(limit + 30)}>
            Show more ({filtered.length - limit} remaining)
          </Button>
        </div>
      )}
    </Card>
  );
}
