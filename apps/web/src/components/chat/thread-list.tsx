"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Loader2, PanelLeftClose, PauseCircle, Pin, Plus, RotateCw, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { AppLogo } from "@/components/brand/app-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Thread } from "@/lib/types";
import { Tooltip } from "@/components/ui/tooltip";
import { ThreadMenu } from "./thread-actions";
import { useChatLayout } from "./layout-store";
import { ListSkeleton, useLiveStatus } from "@/components/ui/skeleton";

function ChannelIcon({ t }: { t: Thread }) {
  if (t.channel === "web") return <span className="flex size-[18px] items-center justify-center rounded-md bg-muted text-muted-foreground"><Globe className="size-3" /></span>;
  return <AppLogo appId={t.channel} size={18} />;
}

function Row({ t }: { t: Thread }) {
  const pathname = usePathname();
  const active = pathname === `/chat/${t.id}`;
  const closeDrawer = useChatLayout((s) => s.setDrawerOpen);
  return (
    <Link href={`/chat/${t.id}`} onClick={() => closeDrawer(false)} aria-current={active ? "page" : undefined} className={cn("group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors hover:bg-card", active && "bg-card shadow-sm ring-1 ring-border")}>
      <ChannelIcon t={t} />
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate", active ? "font-medium" : "")}>{t.title}</span>
        <span className="block truncate text-[11.5px] text-muted-foreground">
          {t.channelLabel ?? "Web"} · {t.updatedAt}
        </span>
      </span>
      {t.status === "running" && <Loader2 className="size-3.5 animate-spin text-primary" />}
      {t.status === "waiting" && <PauseCircle className="size-3.5 text-saffron" />}
      <ThreadMenu thread={t} className="opacity-100 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100" />
    </Link>
  );
}

/**
 * Chat history. `mode` decides the header control: the wide-screen panel collapses to a rail,
 * the small-screen drawer closes.
 */
export function ThreadList({ mode = "panel", focusSearch = false }: { mode?: "panel" | "drawer"; focusSearch?: boolean }) {
  const threads = useApp((s) => s.threads);
  const { ready, error, retry } = useLiveStatus();
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const setCollapsed = useChatLayout((s) => s.setHistoryCollapsed);
  const setDrawerOpen = useChatLayout((s) => s.setDrawerOpen);
  useEffect(() => {
    if (focusSearch) search.current?.focus();
  }, [focusSearch]);
  const filtered = threads.filter((t) => t.title.toLowerCase().includes(q.toLowerCase()));
  const pinned = filtered.filter((t) => t.pinned);
  const rest = filtered.filter((t) => !t.pinned);

  return (
    <div className="flex h-full flex-col gap-3 bg-sidebar p-3">
      <div className="flex items-center gap-1.5">
        <Button asChild className="min-w-0 flex-1 justify-start">
          <Link href="/chat" onClick={() => setDrawerOpen(false)}>
            <Plus /> New task
          </Link>
        </Button>
        {mode === "panel" ? (
          <Tooltip content="Collapse chat history">
            <Button variant="ghost" size="icon-sm" aria-label="Collapse chat history" onClick={() => setCollapsed(true)}>
              <PanelLeftClose />
            </Button>
          </Tooltip>
        ) : (
          <Button variant="ghost" size="icon-sm" aria-label="Close chat history" onClick={() => setDrawerOpen(false)}>
            <X />
          </Button>
        )}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input ref={search} type="search" aria-label="Search chats" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQ("")} placeholder="Search chats" className="h-8 w-full rounded-lg border border-border bg-card pl-8 pr-2 text-[12.5px] outline-none focus:border-ring/60" />
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {pinned.length > 0 && (
          <>
            <p className="flex items-center gap-1 px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
              <Pin className="size-3" /> Pinned
            </p>
            {pinned.map((t) => <Row key={t.id} t={t} />)}
          </>
        )}
        <p className="px-2.5 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">Recent</p>
        {rest.map((t) => <Row key={t.id} t={t} />)}
        {/* Chats made in this tab can exist before the workspace loads, so the skeleton follows them. */}
        {!ready && !error && <ListSkeleton rows={8} dense avatar={false} trailing={false} label="Loading chats…" />}
        {!ready && error && (
          <div className="flex flex-col items-center gap-2 px-2.5 py-6 text-center text-[12.5px] text-muted-foreground" role="alert">
            Couldn't load your chats.
            <Button size="sm" variant="outline" onClick={retry}>
              <RotateCw /> Retry
            </Button>
          </div>
        )}
        {ready && filtered.length === 0 && <p className="px-2.5 py-6 text-center text-[12.5px] text-muted-foreground">{q ? "No chats match" : "No chats yet"}</p>}
      </div>
      <div className="rounded-xl border border-border bg-card p-3 text-[12px] text-muted-foreground">
        Chats from <b className="text-foreground">Slack, WhatsApp & Teams</b> appear here too — same Medha, same memory.
      </div>
    </div>
  );
}
