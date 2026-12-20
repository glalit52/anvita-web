"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FolderOpen, MessageSquare, Search } from "lucide-react";
import { PageContainer } from "@/components/shell/app-shell";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ArtifactPanel } from "@/components/chat/artifact-panel";
import { artifactIcon, artifactTone, useChatUI } from "@/components/chat/message";
import { ChannelIcon } from "@/components/chat/channel-icon";
import { isLive } from "@/lib/api";
import { useApp } from "@/lib/store";
import type { Artifact, Thread } from "@/lib/types";
import { cn } from "@/lib/utils";

const kinds: { id: Artifact["kind"] | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pdf", label: "PDFs" },
  { id: "sheet", label: "Spreadsheets" },
  { id: "chart", label: "Charts" },
  { id: "dashboard", label: "Dashboards" },
  { id: "doc", label: "Docs" },
  { id: "app", label: "Apps" },
];

interface FileRow {
  artifact: Artifact;
  thread: Thread;
  by: string;
  time: string;
}

/** Every file Medha made or was given, across all conversations — Viktor buries these inside threads. */
export default function FilesPage() {
  const threads = useApp((s) => s.threads);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Artifact["kind"] | "all">("all");
  const artifact = useChatUI((s) => s.artifact);
  const open = useChatUI((s) => s.open);
  useEffect(() => () => open(null), [open]);

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const out: FileRow[] = [];
    for (const t of threads)
      for (const m of t.messages)
        for (const b of m.blocks)
          if (b.type === "artifact" && !seen.has(b.artifact.id)) {
            seen.add(b.artifact.id);
            out.push({ artifact: b.artifact, thread: t, by: m.role === "assistant" ? "Medha" : m.author ?? "You", time: b.artifact.createdAt ?? m.time ?? t.updatedAt });
          }
    return out;
  }, [threads]);

  const shown = rows.filter((r) => (kind === "all" || r.artifact.kind === kind) && (!q || `${r.artifact.title} ${r.artifact.subtitle ?? ""} ${r.thread.title}`.toLowerCase().includes(q.toLowerCase())));
  const counts = Object.fromEntries(kinds.map((k) => [k.id, k.id === "all" ? rows.length : rows.filter((r) => r.artifact.kind === k.id).length]));

  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1 overflow-y-auto">
        <PageContainer>
          <PageHeader title="Files" description={isLive() ? "Reports, sheets and dashboards from your recent conversations." : "Every report, sheet, chart and dashboard Medha made or was given — across all conversations."} />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files" aria-label="Search files" className="pl-8" />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {kinds.map((k) => (
                <button key={k.id} onClick={() => setKind(k.id)} aria-pressed={kind === k.id} className={cn("shrink-0 rounded-full border px-3 py-1 text-[12.5px] cursor-pointer", kind === k.id ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
                  {k.label} <span className="tabular-nums opacity-70">{counts[k.id]}</span>
                </button>
              ))}
            </div>
          </div>
          {shown.length === 0 ? (
            <div className="mt-8">
              <EmptyState icon={<FolderOpen />} title={rows.length ? "No files match" : "No files yet"} description={rows.length ? "Try another search or type." : "Ask Medha for a report, spreadsheet or dashboard and it appears here."} />
            </div>
          ) : (
            <Card className="mt-4 divide-y divide-border">
              {shown.map((r) => {
                const Icon = artifactIcon[r.artifact.kind];
                return (
                  <div key={r.artifact.id} className={cn("flex items-center gap-3 px-4 py-3", artifact?.id === r.artifact.id && "bg-muted/60")} data-testid="file-row">
                    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", artifactTone[r.artifact.kind])}>
                      <Icon className="size-5" />
                    </span>
                    <button className="min-w-0 flex-1 text-left cursor-pointer" onClick={() => open(r.artifact)} aria-label={`Open ${r.artifact.title}`}>
                      <p className="truncate text-[13.5px] font-medium hover:underline">{r.artifact.title}</p>
                      <p className="truncate text-[12px] text-muted-foreground">
                        {r.artifact.subtitle ? `${r.artifact.subtitle} · ` : ""}
                        {r.by} · {r.time}
                        {r.artifact.size ? ` · ${r.artifact.size}` : ""}
                      </p>
                    </button>
                    <Link href={`/chat/${r.thread.id}`} className="hidden max-w-56 items-center gap-1.5 truncate rounded-lg px-2 py-1 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground sm:flex" title="Open the conversation">
                      <ChannelIcon channel={r.thread.channel} size={14} />
                      <span className="truncate">{r.thread.title}</span>
                    </Link>
                    <Link href={`/chat/${r.thread.id}`} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted sm:hidden" aria-label="Open the conversation">
                      <MessageSquare className="size-4" />
                    </Link>
                  </div>
                );
              })}
            </Card>
          )}
        </PageContainer>
      </div>
      {artifact && (
        <div className="fixed inset-0 z-40 md:static md:z-auto md:w-[46%] md:max-w-[680px] md:shrink-0 md:border-l md:border-border">
          <ArtifactPanel artifact={artifact} onClose={() => open(null)} />
        </div>
      )}
    </div>
  );
}
