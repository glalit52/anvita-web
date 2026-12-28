"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Check, MessageSquare, Plug, UserPlus, Workflow, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useApp } from "@/lib/store";
import { getSession } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Apps every workspace has from day one; they don't count as "connected an app". */
export const BUILT_IN_APPS = ["web", "sandbox"];

const key = () => `medha-get-started-hidden:${getSession()?.workspaceId ?? ""}`;

/**
 * First-run checklist on Home. Every step is derived from real workspace data, so it ticks itself
 * off as people do things anywhere in the app, and disappears once everything is done (or hidden).
 */
export function GetStarted() {
  const connections = useApp((s) => s.connections);
  const workers = useApp((s) => s.workers);
  const threads = useApp((s) => s.threads);
  const knowledge = useApp((s) => s.knowledgeBases);
  const members = useApp((s) => s.members);
  const role = useApp((s) => s.workspaceInfo.role);
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(localStorage.getItem(key()) === "1"), []);

  const canManage = role === "owner" || role === "admin" || role === undefined;
  const steps = [
    { id: "ask", icon: MessageSquare, title: "Give Medha its first task", body: "Ask for a report, a reconciliation or a draft. Medha shows a plan and a credit estimate first.", href: "/chat", cta: "Ask Medha", done: threads.length > 0 },
    { id: "connect", icon: Plug, title: "Connect a business app", body: "Gmail, Slack, HubSpot, Tally, Shopify and 30+ more. Medha only acts with the access you grant.", href: "/integrations", cta: "Browse apps", done: connections.some((c) => !BUILT_IN_APPS.includes(c.appId)) },
    { id: "worker", icon: Workflow, title: "Put an AI Worker on a job", body: "Install a ready-made team from the Marketplace or describe one in plain language.", href: "/workers/new", cta: "Create a Worker", done: workers.length > 0 },
    { id: "knowledge", icon: BookOpen, title: "Add company knowledge", body: "Upload policies, price lists or SOPs so answers come with citations from your own documents.", href: "/knowledge", cta: "Add documents", done: knowledge.length > 0 },
    ...(canManage ? [{ id: "invite", icon: UserPlus, title: "Invite your team", body: "Credits are shared per workspace, not per seat. Approvals can go to the right people.", href: "/settings/members", cta: "Invite people", done: members.length > 1 }] : []),
  ];
  const done = steps.filter((s) => s.done).length;
  if (hidden || done === steps.length) return null;
  const next = steps.find((s) => !s.done);

  return (
    <Card className="mt-6 overflow-hidden p-0">
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 md:px-6">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Get your workspace ready</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {done} of {steps.length} done · most teams finish this in about 10 minutes
          </p>
          <div className="mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Setup progress">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(key(), "1");
            setHidden(true);
          }}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Hide setup checklist"
          title="Hide checklist"
        >
          <X className="size-4" />
        </button>
      </div>
      <ol className="grid divide-y divide-border md:grid-cols-2 md:divide-y-0 xl:grid-cols-5 xl:divide-x">
        {steps.map((s, i) => (
          <li key={s.id} className={cn("flex flex-col gap-2 px-5 py-4 md:border-border md:[&:nth-child(n+3)]:border-t xl:[&:nth-child(n+3)]:border-t-0", s.id === next?.id && "bg-primary-soft/40")}>
            <div className="flex items-center gap-2.5">
              <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold", s.done ? "bg-success text-white" : s.id === next?.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                {s.done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <p className={cn("text-[13.5px] font-medium leading-snug", s.done && "text-muted-foreground line-through decoration-muted-foreground/40")}>{s.title}</p>
            </div>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">{s.body}</p>
            {!s.done && (
              <Link href={s.href} className="mt-auto inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:underline">
                {s.cta} <ArrowRight className="size-3.5" />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
