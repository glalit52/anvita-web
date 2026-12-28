"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BriefcaseBusiness, Check, Plus, RotateCcw } from "lucide-react";
import type { Artifact } from "@/lib/types";
import { ArtifactPanel } from "@/components/chat/artifact-panel";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { get, put } from "@/lib/api";
import { useApp } from "@/lib/store";
import { PageContainer } from "@/components/shell/app-shell";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ListSkeleton, LoadError, useLiveStatus } from "@/components/ui/skeleton";

type Job = {
  id: string;
  title: string;
  memberId: string;
  owner: string | null;
  files: Artifact[];
  dueAt: string | null;
  completedAt: string | null;
  status: string;
};

function localTime(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function JobsPage() {
  const threads = useApp(s => s.threads);
  const { ready } = useLiveStatus();
  const members = useApp(s => s.members);
  const email = useApp(s => s.profile.email);
  const eligible = members.filter(m => m.status === "active" && m.role !== "viewer");
  const [file, setFile] = useState<Artifact | null>(null);
  const [requested, setRequested] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState<Job | null>(null);
  const [showDone, setShowDone] = useState(false);
  const available = threads.filter(t => !jobs.some(j => j.id === t.id));
  const visible = jobs.filter(j => Boolean(j.completedAt) === showDone);

  useEffect(() => {
    let active = true;
    const id = new URLSearchParams(location.search).get("thread");
    get<{ data: Job[] }>("/jobs").then(result => {
      if (active && id && revision === 0) {
        const tracked = result.data.find(job => job.id === id);
        if (tracked) {
          setShowDone(!!tracked.completedAt);
          if (!tracked.completedAt) setEditing(tracked);
        } else setRequested(id);
      }
      if (active) { setJobs(result.data); setError(""); }
    }).catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  async function save(id: string, memberId: string, dueAt: string | null, completed: boolean) {
    setBusy(true);
    try {
      await put(`/threads/${encodeURIComponent(id)}/job`, { memberId, dueAt, completed });
      setRequested("");
      setEditing(null);
      setRevision(n => n + 1);
      toast.success(completed ? "Job completed" : "Job saved");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <PageContainer className="max-w-4xl">
    <PageHeader title="Jobs" description="Assign a conversation to a teammate and follow the work through to completion." />
    <form key={editing?.id ?? requested} className="my-6 grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const due = String(data.get("due"));
      void save(String(data.get("thread")), String(data.get("owner")), due ? new Date(due).toISOString() : null, false);
    }}>
      <label className="grid gap-2 text-sm sm:col-span-2">Conversation
        <Select name="thread" required defaultValue={editing?.id ?? requested}>
          {editing ? <option value={editing.id}>{editing.title}</option> : <option value="">Choose a recent conversation</option>}
          {!editing && available.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
        </Select>
        {!editing && !loading && ready && !available.length && <span className="text-[12px] text-muted-foreground">No conversations to track yet. Start a chat with Medha, then come back to assign it to a teammate with a due date.</span>}
      </label>
      <label className="grid gap-2 text-sm">Owner
        <Select required name="owner" defaultValue={editing?.memberId ?? eligible.find(m => m.email === email)?.id}>
          {eligible.map(m => <option key={m.id} value={m.id}>{m.name} · {m.email}</option>)}
        </Select>
      </label>
      <label className="grid gap-2 text-sm">Due in your local time
        <Input type="datetime-local" name="due" defaultValue={localTime(editing?.dueAt)} />
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <Button disabled={busy || loading || !!error || (!editing && !available.length)}>{editing ? <Check /> : <Plus />}{editing ? "Save changes" : "Track job"}</Button>
        {editing ? <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button> : <Button type="button" variant="ghost" asChild><Link href="/chat">Start a chat</Link></Button>}
      </div>
    </form>
    <div className="mb-4 flex gap-2">
      {["Active", "Completed"].map((label, i) => <Button key={label} size="sm" variant={showDone === Boolean(i) ? "default" : "outline"} onClick={() => setShowDone(Boolean(i))}>{label}{loading ? "" : ` (${jobs.filter(j => Boolean(j.completedAt) === Boolean(i)).length})`}</Button>)}
    </div>
    {error ? <LoadError message={error} onRetry={() => { setError(""); setLoading(true); setRevision(n => n + 1); }} /> : loading ? <ListSkeleton rows={4} label="Loading jobs…" /> : !visible.length ?
      <EmptyState icon={<BriefcaseBusiness />} title={showDone ? "No completed jobs" : "No active jobs"} description={showDone ? "Completed conversations appear here." : "Select a conversation above to track it."} /> :
      visible.map(job => <article key={job.id} className="flex flex-wrap items-center gap-3 border-b py-4">
        <div className="min-w-0 flex-1">
          <Link className="font-medium hover:underline" href={`/chat/${job.id}`}>{job.title}</Link>
          <p className="mt-1 text-sm text-muted-foreground">{job.owner ?? "Former member"} · {job.dueAt ? new Date(job.dueAt).toLocaleString() : "No deadline"}</p>
          {job.files?.map(artifact => <button type="button" key={artifact.id} onClick={() => setFile(artifact)} className="mt-2 block break-words text-left text-xs text-primary underline">
            {artifact.title} · {artifact.createdAt && new Date(artifact.createdAt).toLocaleString()}
          </button>)}
        </div>
        {!showDone && job.dueAt && Date.parse(job.dueAt) < Date.now() && <Badge variant="danger">Overdue</Badge>}
        {!showDone && <Button size="sm" variant="ghost" onClick={() => setEditing(job)}>Edit</Button>}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void save(job.id, job.memberId, job.dueAt, !showDone)}>
          {showDone ? <RotateCcw /> : <Check />}{showDone ? "Reopen" : "Complete"}
        </Button>
      </article>)}
    <Dialog open={!!file} onOpenChange={open => { if (!open) setFile(null); }}>
      <DialogContent side="right">
        <DialogTitle className="sr-only">{file?.title ?? "Job file"}</DialogTitle>
        {file && <ArtifactPanel artifact={file} onClose={() => setFile(null)} />}
      </DialogContent>
    </Dialog>
  </PageContainer>;
}
