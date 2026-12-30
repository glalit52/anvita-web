"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowDown, Check, Globe, PanelLeft, Pencil, Share2, Users, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { ThreadMenu, copyThreadLink } from "@/components/chat/thread-actions";
import { useHydrated } from "@/components/workers/use-hydrated";
import { useApp } from "@/lib/store";
import { runAgent } from "@/lib/simulate";
import { toast } from "sonner";
import { get, post, isLive } from "@/lib/api";
import { loadThread } from "@/lib/backend";
import { Message, useChatUI } from "@/components/chat/message";
import { Composer } from "@/components/chat/composer";
import { ArtifactPanel } from "@/components/chat/artifact-panel";
import { PREVIEW_DEFAULT_RATIO, PREVIEW_MIN, clamp, toggleHistory, useChatLayout } from "@/components/chat/layout-store";
import { ResizeHandle } from "@/components/chat/resize-handle";
import { useStickToBottom } from "@/components/chat/use-stick-to-bottom";
import { Tooltip } from "@/components/ui/tooltip";
import { AppLogo } from "@/components/brand/app-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { LoadError, ThreadSkeleton, useLiveStatus } from "@/components/ui/skeleton";

export default function ThreadPage() {
  const { id } = useParams<{ id: string }>();
  const thread = useApp((s) => s.threads.find((t) => t.id === id));
  const artifact = useChatUI((s) => s.artifact);
  const openArtifact = useChatUI((s) => s.open);
  const updateThread = useApp((s) => s.updateThread);
  const me = useApp((s) => s.profile.name);
  const members = useApp((s) => s.members);
  const hydrated = useHydrated();
  // Preview pane width: the saved drag width, else a share of the chat area; never so wide the chat can't be read.
  const rowRef = useRef<HTMLDivElement>(null);
  const savedPreview = useChatLayout((s) => s.previewWidth);
  const setPreviewWidth = useChatLayout((s) => s.setPreviewWidth);
  const [rowWidth, setRowWidth] = useState(0);
  const previewFrom = useRef(0);
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setRowWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [artifact]);
  const previewMax = Math.max(PREVIEW_MIN, rowWidth - 380);
  const previewWidth = clamp(hydrated && savedPreview ? savedPreview : Math.min(rowWidth * PREVIEW_DEFAULT_RATIO || 560, 760), PREVIEW_MIN, previewMax);
  type ActiveRun = { id: string; workerId: string | null; pausedByUser: boolean };
  const [activeRun, setActiveRun] = useState<ActiveRun | null>(null);
  useEffect(() => {
    setActiveRun(null);
    if (!thread || thread.status === "done") return;
    let active = true;
    get<{ data: ActiveRun[] }>(`/runs?threadId=${encodeURIComponent(id)}&status=queued,running,waiting,waiting_auth,waiting_approval&limit=1`)
      .then(result => { if (active) setActiveRun(result.data[0] ?? null); })
      .catch(error => { if (active) toast.error(error.message); });
    return () => { active = false; };
  }, [id, thread?.status]);
  async function controlRun(action: "pause" | "cancel") {
    if (!activeRun) return;
    setStopping(true);
    try {
      const result = await post<ActiveRun>(`/runs/${activeRun.id}/${action}`, action === "pause" ? { paused: !activeRun.pausedByUser } : {});
      setActiveRun(action === "cancel" ? null : result);
      await loadThread(id);
    } catch (err) { toast.error((err as Error).message); }
    finally { setStopping(false); }
  }
  const [stopping, setStopping] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  // Follow the conversation as it grows (streamed text included) while the reader is at the bottom.
  const { scrollRef, contentRef, atBottom, toBottom } = useStickToBottom<HTMLDivElement, HTMLDivElement>(id, !!thread);
  const lastMsg = thread?.messages.at(-1);
  // Sending a message always brings the newest content into view, even after scrolling up.
  const lastUserId = lastMsg?.role === "user" ? lastMsg.id : undefined;
  useEffect(() => {
    if (lastUserId) toBottom(true);
  }, [lastUserId, toBottom]);

  useEffect(() => () => openArtifact(null), [id, openArtifact]);

  // Live mode: the thread list has no messages; fetch this conversation's history.
  const liveReady = useApp((s) => s.liveReady);
  const { error: loadError, retry } = useLiveStatus();
  const [history, setHistory] = useState<{ id: string; status: "loaded" | "failed" } | null>(null);
  useEffect(() => {
    let active = true;
    setHistory(null);
    if (liveReady) void loadThread(id).then(
      ok => { if (active) setHistory({ id, status: ok ? "loaded" : "failed" }); },
      () => { if (active) setHistory({ id, status: "failed" }); },
    );
    return () => { active = false; };
  }, [id, liveReady]);

  if (!thread && !hydrated)
    return loadError ? (
      <div className="p-10">
        <LoadError message={loadError} onRetry={retry} />
      </div>
    ) : (
      <ThreadSkeleton />
    );

  if (!thread)
    return (
      <div className="p-10">
        <EmptyState icon={<Globe />} title="Chat not found" description="It may have been deleted or belongs to another workspace." action={<Button asChild size="sm"><Link href="/chat">New task</Link></Button>} />
      </div>
    );

  const running = thread.status === "running";

  return (
    <div ref={rowRef} className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-border px-4 py-2.5 md:px-6">
          <Tooltip content="Chat history" side="bottom">
            <Button variant="ghost" size="icon-sm" aria-label="Toggle chat history" className="-ml-1.5" onClick={toggleHistory}>
              <PanelLeft />
            </Button>
          </Tooltip>
          {thread.channel === "web" ? <Globe className="size-4 text-muted-foreground" /> : <AppLogo appId={thread.channel} size={20} />}
          <div className="min-w-0 flex-1">
            {editing ? (
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (title.trim()) updateThread(thread.id, { title: title.trim() });
                  setEditing(false);
                }}
              >
                <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} className="h-7 max-w-md text-[14px] font-semibold" aria-label="Chat title" />
                <Button type="submit" size="icon-sm" variant="ghost" aria-label="Save title">
                  <Check />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Cancel" onClick={() => setEditing(false)}>
                  <X />
                </Button>
              </form>
            ) : (
              <button
                onClick={() => {
                  setTitle(thread.title);
                  setEditing(true);
                }}
                className="group flex max-w-full items-center gap-1.5 text-left cursor-pointer"
                title="Rename"
              >
                <span className="truncate text-[14px] font-semibold">{thread.title}</span>
                <Pencil className="size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            )}
            <p className="hidden truncate text-[12px] text-muted-foreground sm:block">{thread.channelLabel ? `Synced from ${thread.channelLabel}` : "Web chat"} · visible to you and workspace admins</p>
          </div>
          {thread.status === "waiting" && <Badge variant="saffron" className="hidden sm:inline-flex">Waiting on you</Badge>}
          {running && <Badge variant="info">Running</Badge>}
          {activeRun && (running || thread.status === "waiting") && <>
            {!activeRun.workerId && <Button size="sm" variant="outline" disabled={stopping} onClick={() => controlRun("pause")}>
              {activeRun.pausedByUser ? "Resume" : "Pause"}
            </Button>}
            <Button size="sm" variant="outline" disabled={stopping} onClick={() => controlRun("cancel")}>Stop run</Button>
          </>}
          <Button variant="outline" size="sm" asChild><Link href={`/jobs?thread=${encodeURIComponent(thread.id)}`}>Track job</Link></Button>
          <Button variant="ghost" size="icon-sm" aria-label="Share" onClick={() => copyThreadLink(thread.id)}>
            <Share2 />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Participants">
                <Users />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3">
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground">Can see this chat</p>
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-[13px]">
                  <Avatar name={me} size={24} /> {me} <span className="ml-auto text-[11px] text-muted-foreground">owner</span>
                </div>
                {members
                  .filter((m) => m.role === "admin" || m.role === "owner")
                  .filter((m) => m.name !== me)
                  .map((m) => (
                    <div key={m.id} className="flex items-center gap-2 text-[13px]">
                      <Avatar name={m.name} size={24} /> {m.name} <span className="ml-auto text-[11px] text-muted-foreground">{m.role}</span>
                    </div>
                  ))}
                {thread.channelLabel && <p className="text-[12px] text-muted-foreground">Plus everyone in {thread.channelLabel}.</p>}
              </div>
              <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => copyThreadLink(thread.id)}>
                Copy invite link
              </Button>
            </PopoverContent>
          </Popover>
          <ThreadMenu
            thread={thread}
            className="p-2"
            onRename={() => {
              setTitle(thread.title);
              setEditing(true);
            }}
          />
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
          <div ref={contentRef} className="mx-auto flex max-w-3xl flex-col gap-7 px-4 py-6 md:px-6">
            {/* Messages come with the thread fetch; until then show the transcript's shape. */}
            {history?.id !== id && thread.messages.length === 0 && <ThreadSkeleton className="px-0 py-0" />}
            {history?.id === id && history.status === "failed" && thread.messages.length === 0 && (
              <LoadError
                compact
                message="The conversation history didn't load."
                onRetry={() => {
                  setHistory(null);
                  void loadThread(id).then(
                    (ok) => setHistory({ id, status: ok ? "loaded" : "failed" }),
                    () => setHistory({ id, status: "failed" }),
                  );
                }}
              />
            )}
            {history?.id === id && history.status === "loaded" && thread.messages.length === 0 && (
              <p className="py-20 text-center text-[13px] text-muted-foreground">Send a message to continue this conversation.</p>
            )}
            {thread.messages.map((m) => (
              <Message key={m.id} message={m} threadId={thread.id} onSuggestion={(s) => runAgent(thread.id, s)} />
            ))}
          </div>
        </div>
        {!atBottom && (
          <button
            type="button"
            onClick={() => toBottom(true)}
            className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-medium text-foreground shadow-md transition-colors hover:bg-muted"
          >
            <ArrowDown className="size-3.5" /> {running ? "Medha is writing · Jump to latest" : "Jump to latest"}
          </button>
        )}
        </div>
        <div className="mx-auto w-full max-w-3xl px-4 pb-4 md:px-6">
          <Composer onSubmit={(t, extras) => runAgent(thread.id, t, extras)} disabled={running} placeholder={running ? "Medha is working… you can still add context" : "Reply, refine or ask a follow-up…"} />
          <p className="mt-1.5 text-center text-[11px] text-muted-foreground">Medha asks before sending, paying or changing records. Every action is logged.</p>
        </div>
      </div>
      {artifact && (
        <>
          <ResizeHandle
            className="hidden md:block"
            label="Resize preview"
            value={previewWidth}
            min={PREVIEW_MIN}
            max={previewMax}
            onStart={() => (previewFrom.current = previewWidth)}
            // The handle sits on the preview's left edge: dragging left widens it.
            onResize={(dx) => setPreviewWidth(clamp(previewFrom.current - dx, PREVIEW_MIN, previewMax))}
            onStep={(dx) => setPreviewWidth(clamp(previewWidth - dx, PREVIEW_MIN, previewMax))}
            onReset={() => setPreviewWidth(null)}
          />
          <div style={{ "--preview-w": `${previewWidth}px` } as React.CSSProperties} className="fixed inset-0 z-40 md:static md:z-auto md:w-[var(--preview-w)] md:shrink-0 md:border-l md:border-border">
            <ArtifactPanel
              artifact={artifact}
              onClose={() => openArtifact(null)}
              expanded={previewWidth >= previewMax - 1}
              onToggleExpand={() => setPreviewWidth(previewWidth >= previewMax - 1 ? null : previewMax)}
            />
          </div>
        </>
      )}
    </div>
  );
}
