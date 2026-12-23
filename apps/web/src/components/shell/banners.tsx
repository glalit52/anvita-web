"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Info, KeyRound, TriangleAlert, X } from "lucide-react";
import { useApp } from "@/lib/store";
import { endSupportSession, get, isLive, supportSession, type SupportSessionInfo } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Announcement { id: string; title: string; body: string; level: "info" | "warning" | "critical" }
const DISMISSED = "anvita-dismissed-announcements";

/** Platform announcements and the read-only support session notice, above every page. */
export function Banners() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [support, setSupport] = useState<SupportSessionInfo | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [modelReady, setModelReady] = useState(true);
  const role = useApp((s) => s.workspaceInfo.role);
  const ready = useApp((s) => s.liveReady);
  useEffect(() => {
    if (!ready || supportSession()) return;
    get<{ ready?: boolean }>("/models").then((m) => setModelReady(m.ready !== false), () => {});
  }, [ready]);
  useEffect(() => {
    setSupport(supportSession());
    try {
      setDismissed(JSON.parse(localStorage.getItem(DISMISSED) ?? "[]") as string[]);
    } catch {
      // storage unavailable
    }
    get<{ data: Announcement[] }>("/announcements").then((r) => setItems(r.data), () => {});
  }, []);
  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50);
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED, JSON.stringify(next));
    } catch {
      // storage unavailable
    }
  };
  const shown = items.filter((a) => a.level === "critical" || !dismissed.includes(a.id));
  const canFix = role === "owner" || role === "admin";
  if (!support && shown.length === 0 && modelReady) return null;
  return (
    <div className="shrink-0">
      {support && (
        <div className="flex flex-wrap items-center gap-2 bg-saffron px-4 py-1.5 text-[12.5px] font-medium text-white" role="status" data-testid="support-banner">
          <Eye className="size-4" />
          <span className="flex-1">Medha Support · viewing {support.workspaceName} read-only until {new Date(support.expiresAt).toLocaleTimeString("en-IN", { timeStyle: "short" })}</span>
          <button
            type="button"
            className="cursor-pointer rounded bg-white/20 px-2 py-0.5 hover:bg-white/30"
            onClick={() => {
              endSupportSession();
              window.location.href = "/admin";
            }}
          >
            End support session
          </button>
        </div>
      )}
      {!modelReady && (
        <div role="status" className="flex flex-wrap items-center gap-2 bg-warning-soft px-4 py-1.5 text-[12.5px] text-warning" data-testid="model-banner">
          <KeyRound className="size-4 shrink-0" />
          <span className="flex-1">
            <span className="font-medium">Medha&apos;s AI model isn&apos;t connected yet</span> — chats and Workers can&apos;t run until it is.
            {canFix ? " Add your Anthropic API key to start." : " Ask a workspace owner or admin to connect it."}
          </span>
          {canFix && (
            <Link href="/settings/models" className="rounded border border-current px-2 py-0.5 font-medium hover:bg-black/5">
              Connect model
            </Link>
          )}
        </div>
      )}
      {shown.map((a) => (
        <div key={a.id} role="status" className={cn("flex items-center gap-2 px-4 py-1.5 text-[12.5px]", a.level === "critical" ? "bg-danger text-white" : a.level === "warning" ? "bg-warning-soft text-warning" : "bg-info-soft text-info")}>
          {a.level === "info" ? <Info className="size-4" /> : <TriangleAlert className="size-4" />}
          <span className="flex-1">
            <span className="font-medium">{a.title}</span>
            {a.body ? ` — ${a.body}` : ""}
          </span>
          {a.level !== "critical" && (
            <button type="button" className="cursor-pointer rounded p-0.5 hover:bg-black/10" aria-label="Dismiss announcement" onClick={() => dismiss(a.id)}>
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
