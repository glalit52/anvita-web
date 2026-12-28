"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, PanelLeftOpen, Plus, Search } from "lucide-react";
import { ThreadList } from "@/components/chat/thread-list";
import { useChatUI } from "@/components/chat/message";
import { HISTORY_DEFAULT, HISTORY_MAX, HISTORY_MIN, clamp, useChatLayout } from "@/components/chat/layout-store";
import { ResizeHandle } from "@/components/chat/resize-handle";
import { useHydrated } from "@/components/workers/use-hydrated";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useApp } from "@/lib/store";

/** Below this width an opened preview collapses the history for room; it comes back on close. */
const AUTO_COMPACT_BELOW = 1680;

/** Collapsed history: a slim rail that keeps New task, search and recent activity one click away. */
function Rail({ onExpand }: { onExpand: (search?: boolean) => void }) {
  const running = useApp((s) => s.threads.filter((t) => t.status === "running" || t.status === "waiting").length);
  return (
    <nav aria-label="Chat history (collapsed)" className="flex h-full w-14 flex-col items-center gap-1.5 border-r border-border bg-sidebar py-3">
      <Tooltip content="Expand chat history" side="right">
        <Button variant="ghost" size="icon-sm" aria-label="Expand chat history" onClick={() => onExpand()}>
          <PanelLeftOpen />
        </Button>
      </Tooltip>
      <Tooltip content="New task" side="right">
        <Button size="icon-sm" aria-label="New task" asChild>
          <Link href="/chat">
            <Plus />
          </Link>
        </Button>
      </Tooltip>
      <Tooltip content="Search chats" side="right">
        <Button variant="ghost" size="icon-sm" aria-label="Search chats" onClick={() => onExpand(true)}>
          <Search />
        </Button>
      </Tooltip>
      <Tooltip content={running ? `${running} chat${running === 1 ? "" : "s"} in progress` : "Chat history"} side="right">
        <Button variant="ghost" size="icon-sm" aria-label="Show chat history" className="relative" onClick={() => onExpand()}>
          <History />
          {running > 0 && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" />}
        </Button>
      </Tooltip>
    </nav>
  );
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const pathname = usePathname();
  const previewOpen = useChatUI((s) => s.artifact !== null);
  const { historyCollapsed, autoCollapsed, historyWidth, drawerOpen, setHistoryCollapsed, setAutoCollapsed, setHistoryWidth, setDrawerOpen } = useChatLayout();
  const [focusSearch, setFocusSearch] = useState(false);
  const dragFrom = useRef(historyWidth);

  // Make room for a preview on narrower desktops, then give the history back when it closes.
  useEffect(() => {
    const s = useChatLayout.getState();
    if (previewOpen && !s.historyCollapsed && window.innerWidth < AUTO_COMPACT_BELOW) setAutoCollapsed(true);
    if (!previewOpen && s.autoCollapsed) setAutoCollapsed(false);
  }, [previewOpen, setAutoCollapsed]);

  // The drawer is for picking a chat; close it on navigation and with Escape.
  useEffect(() => setDrawerOpen(false), [pathname, setDrawerOpen]);
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, setDrawerOpen]);

  // Server render and first paint use the defaults; saved choices apply once storage is read.
  const collapsed = hydrated && (historyCollapsed || autoCollapsed);
  const width = hydrated ? historyWidth : HISTORY_DEFAULT;
  const expand = (search = false) => {
    setFocusSearch(search);
    setHistoryCollapsed(false);
  };

  return (
    <div className="flex h-full">
      <div className="hidden shrink-0 xl:flex">
        {collapsed ? (
          <Rail onExpand={expand} />
        ) : (
          <>
            <aside aria-label="Chat history" style={{ width }} className="h-full border-r border-border">
              <ThreadList focusSearch={focusSearch} />
            </aside>
            <ResizeHandle
              label="Resize chat history"
              value={width}
              min={HISTORY_MIN}
              max={HISTORY_MAX}
              onStart={() => (dragFrom.current = width)}
              onResize={(dx) => setHistoryWidth(dragFrom.current + dx)}
              onStep={(dx) => setHistoryWidth(clamp(width + dx, HISTORY_MIN, HISTORY_MAX))}
              onReset={() => setHistoryWidth(HISTORY_DEFAULT)}
            />
          </>
        )}
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Chat history">
          <button aria-label="Close chat history" className="absolute inset-0 bg-black/40 backdrop-blur-[1px] medha-fade-in" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[min(320px,86vw)] border-r border-border shadow-xl medha-drawer-in">
            <ThreadList mode="drawer" focusSearch />
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
