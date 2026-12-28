"use client";
import { useState } from "react";
import { FlaskConical, Loader2 } from "lucide-react";
import { post } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

type SideEffect = "none" | "write" | "external" | "destructive";
type Fact = string | number | boolean | string[];

export interface Decision {
  effect: "allow" | "approve" | "deny";
  reason: string;
  policyId?: string;
  policyName?: string;
  approvers?: string | null;
}

/** "amount = 7500" → { amount: 7500 }. Lists use commas: "tags = vip, north". Returns the bad line on error. */
export function parseFacts(src: string): { facts: Record<string, Fact> } | { error: string } {
  const facts: Record<string, Fact> = {};
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^([A-Za-z_][\w.]*)\s*[=:]\s*(.*)$/.exec(line);
    if (!m) return { error: `Write each fact as name = value (line: “${line}”)` };
    const [, key, value] = m;
    const v = value.trim();
    if (/^-?\d+(\.\d+)?$/.test(v)) facts[key.toLowerCase()] = Number(v);
    else if (v === "true" || v === "false") facts[key.toLowerCase()] = v === "true";
    else if (v.includes(",")) facts[key.toLowerCase()] = v.split(",").map((s) => s.trim()).filter(Boolean);
    else facts[key.toLowerCase()] = v.replace(/^["']|["']$/g, "");
  }
  return { facts };
}

const effectCopy: Record<Decision["effect"], { label: string; variant: "success" | "warning" | "danger"; line: string }> = {
  allow: { label: "Allowed", variant: "success", line: "Medha would go ahead without asking." },
  approve: { label: "Needs approval", variant: "warning", line: "Medha would pause and ask before acting." },
  deny: { label: "Blocked", variant: "danger", line: "Medha would refuse and tell the requester why." },
};

/** Ask the server's policy engine what it would decide for an action (POST /policies/evaluate). */
export function PolicyTester({ initialAction = "" }: { initialAction?: string }) {
  const [action, setAction] = useState(initialAction || "razorpay.refunds.create");
  const [sideEffect, setSideEffect] = useState<SideEffect>("external");
  const [factsSrc, setFactsSrc] = useState("amount = 7500");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);

  const run = async () => {
    const parsed = parseFacts(factsSrc);
    if ("error" in parsed) return setError(parsed.error);
    if (!action.trim()) return setError("Enter the action to test");
    setBusy(true);
    setError(null);
    try {
      setDecision(await post<Decision>("/policies/evaluate", { action: action.trim(), sideEffect, facts: parsed.facts }));
    } catch (e) {
      setDecision(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = decision ? effectCopy[decision.effect] : null;

  return (
    <Card className="mt-6 p-5" data-testid="policy-tester">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <FlaskConical className="size-4" />
        </span>
        <div>
          <h3 className="text-[14px] font-semibold">Test your rules</h3>
          <p className="text-[12.5px] text-muted-foreground">See what the policy engine decides for an action before Medha or a Worker tries it. Enabled rules only; nothing is executed.</p>
        </div>
      </div>
      <form
        className="mt-4 grid gap-4 md:grid-cols-[1fr_200px]"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="pt-action">Action</Label>
          <Input id="pt-action" value={action} onChange={(e) => setAction(e.target.value)} className="font-mono text-[13px]" placeholder="razorpay.refunds.create" list="action-presets" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pt-effect">Side effect</Label>
          <Select id="pt-effect" value={sideEffect} onChange={(e) => setSideEffect(e.target.value as SideEffect)}>
            <option value="none">Read only</option>
            <option value="write">Writes data</option>
            <option value="external">Reaches outside (money, messages)</option>
            <option value="destructive">Deletes or can’t be undone</option>
          </Select>
        </div>
        <div className="grid gap-1.5 md:col-span-2">
          <Label htmlFor="pt-facts">Facts the rules can check</Label>
          <Textarea id="pt-facts" rows={3} value={factsSrc} onChange={(e) => setFactsSrc(e.target.value)} className="font-mono text-[12.5px]" placeholder={"amount = 7500\ncustomer_tier = vip\nchannels = email, whatsapp"} />
          <p className="text-[11.5px] text-muted-foreground">One per line, as name = value. Numbers and true/false are typed; commas make a list.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <FlaskConical />} Run test
          </Button>
          {error && (
            <p role="alert" className="text-[12.5px] text-danger">
              {error}
            </p>
          )}
        </div>
      </form>
      {decision && copy && (
        <div role="status" data-testid="policy-decision" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/40 p-4 text-[13px]">
          <Badge variant={copy.variant} className="text-[12px]">
            {copy.label}
          </Badge>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{decision.reason}</p>
            <p className="text-muted-foreground">
              {copy.line}
              {decision.effect === "approve" && decision.approvers ? ` Approver: ${decision.approvers}.` : ""}
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
