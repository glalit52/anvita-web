"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Bot, Check, Clock, Pencil, ShieldCheck, Workflow, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppLogo } from "@/components/brand/app-logo";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ApprovalPreview } from "./approval-preview";

export function ApprovalCard({ approvalId, compact, selected, onSelect }: { approvalId: string; compact?: boolean; selected?: boolean; onSelect?: (v: boolean) => void }) {
  const approval = useApp((s) => s.approvals.find((a) => a.id === approvalId));
  const role = useApp(s => s.workspaceInfo.role);
  const decide = useApp((s) => s.decideApproval);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  if (!approval) return null;

  const pending = approval.status === "pending";
  const editable = approval.preview.kind === "email" && ["gmail.send", "outlook.send", "whatsapp.send"].includes(approval.action);
  const act = async (decision: "approved" | "rejected") => {
    if (submitting) return;
    const edited = decision === "approved" && editable && approval.preview.kind === "email" && body !== null && body !== approval.preview.body;
    const edits = edited ? (approval.action === "whatsapp.send" ? { text: body } : { body }) : undefined;
    setSubmitting(true);
    try {
      await decide(approval.id, decision, undefined, edits, note.trim() || undefined);
      toast.success(edited ? "Approved with your edits" : decision === "approved" ? "Request approved" : "Request rejected");
      setBody(null);
      setEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your decision");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border bg-card",
        pending ? "border-saffron/50 shadow-[0_0_0_4px] shadow-saffron/10" : "border-border",
        compact ? "" : "shadow-soft",
      )}
    >
      <div className={cn("flex items-start gap-3 px-4 py-3", pending ? "bg-saffron-soft/60" : "bg-subtle")}>
        {onSelect && pending && (
          <input type="checkbox" checked={!!selected} onChange={(e) => onSelect(e.target.checked)} aria-label={`Select ${approval.title}`} className="mt-2 size-4 accent-[var(--primary)]" />
        )}
        <AppLogo appId={approval.appId} size={32} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[14px] font-semibold">{approval.title}</p>
            <Badge variant={approval.risk === "high" ? "danger" : approval.risk === "medium" ? "warning" : "default"}>{approval.risk} risk</Badge>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              {approval.requestedBy.type === "agent" ? <Bot className="size-3.5" /> : <Workflow className="size-3.5" />}
              {approval.requestedBy.name} for {approval.onBehalfOf}
            </span>
            <span className="font-mono text-[11px]">{approval.action}</span>
            {pending && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" /> expires in {approval.expiresIn}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3 px-4 py-3">
        <p className="flex items-start gap-1.5 text-[12.5px] text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
          {approval.reason}
        </p>
        {(role === "owner" || role === "admin") && approval.action !== "workflow.approval" && (
          <Link className="self-start text-xs font-medium text-primary hover:underline" href={`/settings/policies?action=${encodeURIComponent(approval.action)}`}>Create a rule for this action</Link>
        )}
        <ApprovalPreview approval={approval} editable={pending && editing && !submitting} onBodyChange={setBody} bodyOverride={pending ? body ?? undefined : undefined} />
        {pending ? (
          <input aria-label="Decision note" className="rounded-lg border bg-card px-3 py-2 text-sm" placeholder="Add a reason for your decision (optional)" value={note} maxLength={1000} disabled={submitting} onChange={event => setNote(event.target.value)} />
        ) : approval.decisionNote && <p className="whitespace-pre-wrap break-words text-sm">{approval.decisionNote}</p>}
        {pending ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="success" disabled={submitting} onClick={() => act("approved")}>
              <Check /> {editing ? "Save & approve" : "Approve"}
            </Button>
            {!editing && editable && (
              <Button size="sm" variant="outline" disabled={submitting} onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" disabled={submitting} onClick={() => act("rejected")}>
              <X /> Reject
            </Button>

          </div>
        ) : (
          <div className={cn("flex items-center gap-2 text-[13px] font-medium", approval.status === "approved" ? "text-success" : "text-danger")}>
            {approval.status === "approved" ? <Check className="size-4" /> : <X className="size-4" />}
            {approval.status === "expired" ? "Expired" : `${approval.status === "approved" ? "Approved" : "Rejected"} by ${approval.decidedBy ?? "you"}`}
          </div>
        )}
      </div>
    </div>
  );
}
