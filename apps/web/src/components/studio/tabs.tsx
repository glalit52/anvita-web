"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bot, Check, CircleX, Clock, Coins, Copy, FlaskConical, Loader2, Pause, Play, Plus, RotateCcw, ShieldCheck, Sparkles, Trash2, Upload, User, Users, X } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { EvalCase, Worker } from "@/lib/types";
import { get, isLive, post, put } from "@/lib/api";
import { appById } from "@/lib/apps";
import { useApp, useSetting } from "@/lib/store";
import { downloadFile, parseCSV } from "@/lib/download";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { AppLogo } from "@/components/brand/app-logo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/misc";
import { ask, confirm } from "@/components/ui/confirm";
import { cn, sleep } from "@/lib/utils";
import { flushWorker, load } from "@/lib/backend";
import { fetchRun, type Trace } from "@/lib/workflow";
import { TraceView } from "./test-run";
import { ListSkeleton, LoadError, PanelSkeleton, StatTilesSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { ICON_CHOICES, iconFor, iconKey, WorkerIcon } from "@/components/ui/worker-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const uid = () => Math.random().toString(36).slice(2, 8);


function AddCaseDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; onAdd: (c: Omit<EvalCase, "id" | "score" | "pass" | "ms">) => Promise<boolean> }) {
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [input, setInput] = useState("");
  const [expected, setExpected] = useState("");
  const [category, setCategory] = useState("other");
  return (
    <Dialog open={open} onOpenChange={next => { if (!pending.current) onOpenChange(next); }}>
      <DialogContent>
        <DialogTitle>Add test case</DialogTitle>
        <DialogDescription className="mt-1">Describe an input and what a good response must do. Graded by assertions + an LLM judge.</DialogDescription>
        <form
          className="mt-5 grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!input.trim() || !expected.trim()) return;
            if (pending.current) return;
            pending.current = true;
            setSaving(true);
            try {
              if (!await onAdd({ input: input.trim(), expected: expected.trim(), category })) return;
            } finally {
              pending.current = false;
              setSaving(false);
            }
            setInput("");
            setExpected("");
            onOpenChange(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="case-input">Input</Label>
            <Textarea id="case-input" rows={3} value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. My order hasn't arrived and it's been 10 days" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="case-expected">Expected behaviour</Label>
            <Input id="case-expected" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="e.g. Apologise, share tracking, offer escalation" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="case-cat">Category</Label>
            <Select id="case-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {["order_status", "refund", "policy", "product", "language", "safety", "escalation", "other"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={saving} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !input.trim() || !expected.trim()}>
              Add case
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TestTab({ worker }: { worker: Worker }) {
  const [loaded, setLoaded] = useState<(EvalCase & { lastRunAt?: string | null })[] | null>(null);
  const cases = loaded ?? [];
  const [casesError, setCasesError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const path = `/workers/${worker.id}/evals`;
  useEffect(() => {
    let active = true;
    get<{ data: typeof cases }>(path).then(
      (r) => { if (active) { setLoaded(r.data); setCasesError(null); } },
      (err) => { if (!active) return; if (loaded) toast.error(err.message); else setCasesError(err.message); },
    );
    return () => { active = false; };
  }, [path, version]);
  async function addCase(c: Pick<EvalCase, "input" | "expected" | "category">) {
    setBusy(true);
    try {
      await post(path, c);
      setVersion((v) => v + 1);
      return true;
    } catch (err) { toast.error((err as Error).message); return false; }
    finally { setBusy(false); }
  }
  async function run() {
    setBusy(true);
    try {
      await post(`${path}/run`);
      toast.message("Evaluation queued. Refresh results after the worker finishes.");
    } catch (err) { toast.error((err as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-4 p-6">
    <Card><CardHeader><CardTitle>Worker evaluations</CardTitle></CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex gap-2">
          <Button onClick={() => setAdding(true)} disabled={busy}>Add case</Button>
          <Button onClick={run} disabled={busy || !cases.length}>Run suite</Button>
          <Button variant="outline" onClick={() => setVersion((v) => v + 1)}>Refresh results</Button>
        </div>
        {!loaded && (casesError ? <LoadError compact message={casesError} onRetry={() => { setCasesError(null); setVersion((v) => v + 1); }} /> : <ListSkeleton rows={3} avatar={false} label="Loading evaluation cases…" />)}
        {loaded && cases.length === 0 && <p>Add a task and the behaviour you expect to evaluate this Worker.</p>}
        {cases.map((c) => <div key={c.id} className="rounded border p-3">
          <p>{c.input}</p><p className="text-muted-foreground">{c.expected}</p>
          <span>{c.lastRunAt ? `${c.pass ? "Passed" : "Failed"} · ${c.score} · ${c.ms} ms` : "Awaiting evaluation"}</span>
        </div>)}
      </CardContent></Card>
    <AddCaseDialog open={adding} onOpenChange={setAdding} onAdd={addCase} />
  </div>;
}

/* ---------------- Runs ---------------- */
type WorkerRun = {
  id: string; workerId: string; workerVersion: number | null; trigger: string; status: string;
  startedAt: string | null; createdAt: string; endedAt: string | null; durationMs: number;
  steps: number; credits: number;
};
type RunDetail = { retrySteps: string[]; receipts: { action: string; ids: string[]; statuses?: string[]; time?: string }[]; id: string; status: string; trace: Trace | null; error: string | null; stepLog: { label: string; status: string; name: string; credits: number }[] };

const runFilters = [
  { label: "All runs", status: "" },
  { label: "Needs approval", status: "waiting_approval" },
  { label: "Needs connection", status: "waiting_auth" },
  { label: "Failed", status: "failed" },
];

export function RunsTab({ worker }: { worker: Worker }) {
  const [filter, setFilter] = useState("");
  const path = "/runs?" + new URLSearchParams({ workerId: worker.id, limit: "100", ...(filter && { status: filter }) });
  const [snapshot, setSnapshot] = useState<{ path: string; rows: WorkerRun[] } | null>(null);
  const [listError, setListError] = useState("");
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState<WorkerRun | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await get<{ data: WorkerRun[] }>(path);
        if (active) { setSnapshot({ path, rows: result.data }); setListError(""); }
      } catch (error) {
        if (active) setListError((error as Error).message);
      } finally {
        if (active) timer = setTimeout(refresh, 15000);
      }
    }
    setListError("");
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [path, revision]);

  const list = snapshot?.path === path ? snapshot.rows : null;
  const openId = open?.id;
  const currentStatus = list?.find(row => row.id === openId)?.status ?? open?.status;
  useEffect(() => {
    setDetail(null);
    setDetailError("");
    if (!openId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const id = openId;
    async function refreshDetail() {
      try {
        const r = await fetchRun(id);
        if (!active) return;
        setDetailError("");
        setDetail({ retrySteps: r.retrySteps ?? [], receipts: r.receipts ?? [], id: r.id, status: r.status, error: r.error, stepLog: r.stepLog ?? [],
          trace: r.trace ? { ...r.trace, runId: r.id, status: r.status, error: r.error } : null });
        if (!["succeeded", "failed", "cancelled"].includes(r.status)) timer = setTimeout(refreshDetail, 15000);
      } catch (error) {
        if (!active) return;
        setDetailError((error as Error).message);
        if (!["succeeded", "failed", "cancelled"].includes(currentStatus ?? "")) timer = setTimeout(refreshDetail, 15000);
      }
    }
    void refreshDetail();
    return () => { active = false; clearTimeout(timer); };
  }, [openId, currentStatus, revision]);

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter worker runs">
        {runFilters.map(f => <Button key={f.label} size="sm" variant={filter === f.status ? "default" : "outline"} aria-pressed={filter === f.status} onClick={() => setFilter(f.status)}>{f.label}</Button>)}
        <Button size="sm" variant="ghost" onClick={() => setRevision(v => v + 1)}>Refresh</Button>
      </div>
      {listError && list && <p role="alert" className="mb-3 text-sm text-danger">Could not refresh runs. {listError}</p>}
      {!list ? (
        listError ? (
          <LoadError message={listError} onRetry={() => setRevision((v) => v + 1)} />
        ) : (
          <Card>
            <TableSkeleton rows={6} cols={5} label="Loading runs…" />
          </Card>
        )
      ) : list.length === 0 ? (
        <EmptyState icon={<Play />} title={filter ? "No matching runs" : "No runs yet"} description={filter ? "Choose another status to see more runs." : "Start a run in Studio to see it here."} />
      ) : (
        <Card>
          <Table>
            <THead>
              <tr>
                <TH>Run</TH>
                <TH>Trigger</TH>
                <TH>Status</TH>
                <TH>Started</TH>
                <TH className="text-right">Duration</TH>
                <TH className="text-right">Steps</TH>
                <TH className="text-right">Credits</TH>
              </tr>
            </THead>
            <tbody>
              {list.map((r) => (
                <TR key={r.id}>
                  <TD><button className="cursor-pointer font-mono text-xs text-primary underline" onClick={() => setOpen(r)}>{r.id}</button></TD>
                  <TD>{r.trigger}</TD>
                  <TD>
                    <Badge variant={r.status === "succeeded" ? "success" : r.status === "failed" ? "danger" : r.status === "running" ? "info" : "warning"}>{r.status.replace("_", " ")}</Badge>
                  </TD>
                  <TD className="text-muted-foreground">{r.startedAt ? new Date(r.startedAt).toLocaleString() : "Awaiting start"}</TD>
                  <TD className="text-right tabular-nums">{Math.round(r.durationMs / 1000)} s</TD>
                  <TD className="text-right tabular-nums">{r.steps}</TD>
                  <TD className="text-right tabular-nums">{r.credits}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      {list && list.length === 100 && <p className="mt-2 text-sm text-muted-foreground">Showing the latest 100 matching runs.</p>}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent side="right">
          <div className="border-b border-border px-6 py-5">
            <DialogTitle className="font-mono text-base">{open?.id}</DialogTitle>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {worker.name}{open?.workerVersion != null && ` v${open.workerVersion}`} · {open?.trigger} · {detail?.status ?? currentStatus}
            </p>
          </div>
          <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
            {((
              detailError ? <p role="alert">Could not load run details. {detailError} <button className="underline" onClick={() => setRevision(v => v + 1)}>Retry</button></p> : !detail || detail.id !== openId ? (
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              ) : detail.trace ? (
                <TraceView trace={detail.trace} />
              ) : (
                <ol className="flex flex-col gap-2">
                  {detail.error && <p className="rounded-lg bg-danger-soft p-2.5 text-[12px] text-danger">{detail.error}</p>}
                  {detail.stepLog.filter((s) => s.name !== "model.turn").map((s, i) => (
                    <li key={i} className="flex items-center gap-2 text-[13px]">
                      <Badge variant={s.status === "done" ? "success" : "danger"}>{s.status}</Badge> {s.label}
                      <span className="ml-auto text-[12px] text-muted-foreground">{s.credits} cr</span>
                    </li>
                  ))}
                  {detail.stepLog.length === 0 && <p className="text-[13px] text-muted-foreground">No steps recorded.</p>}
                </ol>
              )
            ))}
            <div className="mt-4 flex flex-wrap gap-2">
              {detail && detail.id === openId && detail.receipts.length > 0 && (
                <section className="w-full rounded-xl border p-3 text-sm">
                  <h3 className="font-medium">Provider responses</h3>
                  {detail.receipts.map((receipt, index) => (
                    <p key={index} className="mt-2 break-all">{receipt.action} · {receipt.ids.map((id, i) => receipt.statuses?.[i] ? id + " · " + receipt.statuses[i] : id).join(", ") || "Accepted without a reference"}
                      {receipt.time && <span className="block text-xs text-muted-foreground">{new Date(receipt.time).toLocaleString()}</span>}
                    </p>
                  ))}
                </section>
              )}
              {detail && detail.id === openId && detail.retrySteps.length > 0 && (
                <Button size="sm" disabled={retrying} onClick={async () => {
                  setRetrying(true);
                  try {
                    await post(`/runs/${detail.id}/retry`, {});
                    setFilter("");
                    setRevision(v => v + 1);
                    toast.success("Queued failed reads. Completed steps are preserved.");
                  } catch (error) {
                    toast.error((error as Error).message);
                  } finally {
                    setRetrying(false);
                  }
                }}>Retry failed reads</Button>
              )}
              {detail?.id === openId && detail?.status === "waiting_auth" && <Button asChild size="sm"><Link href="/integrations">Manage connections</Link></Button>}
              {detail?.id === openId && detail?.status === "waiting_approval" && <Button asChild size="sm"><Link href="/approvals">Review approvals</Link></Button>}
              {open && detail && detail.id === open.id && <Button size="sm" variant="outline" onClick={() => {
                const summary = { runId: open.id, workerId: worker.id, workerVersion: open.workerVersion, trigger: open.trigger,
                  status: detail.status, steps: detail.trace?.nodes.map(n => ({ title: n.title, status: n.status })) ?? detail.stepLog.map(s => ({ title: s.label, status: s.status })) };
                downloadFile(`medha-run-${open.id}.json`, JSON.stringify(summary, null, 2), "application/json");
              }}>Download run summary</Button>}
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  if (!open) return;
                  const expected = await ask({ title: "What should the Worker do?", input: { label: "Corrected outcome", minLength: 1 }, confirmLabel: "Save case" });
                  if (!expected?.trim()) return;
                  void post(`/workers/${worker.id}/evals`, { runId: open.id, expected, category: "regression" })
                    .then(() => toast.success("Regression case added"), (error) => toast.error(error.message));
                }}
              >
                <Plus /> Add to eval suite
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------- Versions ---------------- */
export function VersionsTab({ worker }: { worker: Worker }) {
  type Version = { id: string; version: number; note: string | null; publishedBy: string; createdAt: string };
  const [percent, setPercent] = useState(100);
  const [versions, setVersions] = useState<Version[] | null>(null);
  const history = versions ?? [];
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [revision, setRevision] = useState(0);
  const endpoint = `/workers/${worker.id}`;
  useEffect(() => {
    let active = true;
    get<{ data: Version[] }>(`${endpoint}/versions`).then(
      (r) => { if (active) { setVersions(r.data); setHistoryError(null); } },
      (e) => { if (!active) return; if (versions) toast.error(e.message); else setHistoryError(e.message); },
    );
    return () => { active = false; };
  }, [endpoint, revision]);
  async function change(version?: number) {
    if (busy) return;
    if (version && !(await confirm({ title: `Restore version ${version}?`, description: "This replaces the current graph and instructions with the saved version.", confirmLabel: "Restore" }))) return;
    setBusy(true);
    try {
      await flushWorker(worker.id);
      await post(version ? `${endpoint}/versions/${version}/restore` : `${endpoint}/publish`, version ? {} : { note, rolloutPercent: percent });
      await load.workers();
      setRevision((n) => n + 1);
      setNote("");
      setPercent(100);
      toast.success(version ? "Version restored" : "Worker published");
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-4 p-6"><Card>
    <CardHeader><CardTitle>Version history</CardTitle></CardHeader>
    <CardContent className="grid gap-3">
      {history.map((v) => <div key={v.id} className="flex items-center justify-between gap-3 border-b py-2">
        <div><p>v{v.version} · {v.publishedBy}</p><p className="text-muted-foreground">{new Date(v.createdAt).toLocaleString()} {v.note}</p></div>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => change(v.version)}>Restore</Button>
      </div>)}
      {!versions && (historyError ? <LoadError compact message={historyError} onRetry={() => { setHistoryError(null); setRevision((n) => n + 1); }} /> : <ListSkeleton rows={3} avatar={false} dense label="Loading versions…" />)}
      {versions && !history.length && <p>No published versions yet.</p>}
      {worker.baselineVersion && <div className="grid gap-2 rounded-lg border p-3 text-sm">
        <p>v{worker.version} receives {worker.rolloutPercent}% of new runs. The rest use v{worker.baselineVersion}.</p>
        <div className="flex flex-wrap gap-2">{[0, 10, 25, 50, 100].map(value =>
          <Button key={value} variant="outline" size="sm" disabled={busy || value === worker.rolloutPercent || worker.status !== "canary"} onClick={async () => {
            setBusy(true);
            try {
              await post(endpoint + "/rollout", { version: worker.version, percent: value });
              await load.workers();
            } catch (error) { toast.error((error as Error).message); }
            finally { setBusy(false); }
          }}>{value === 0 ? "Roll back" : value + "%"}</Button>)}</div>
      </div>}
      {worker.version > 0 && !worker.baselineVersion && <>
        <Label htmlFor="rollout">Share of new runs for this version</Label>
        <Select id="rollout" value={percent} onChange={event => setPercent(Number(event.target.value))}>
          {[100, 10, 25, 50].map(value => <option key={value} value={value}>{value}%</option>)}
        </Select>
        {percent < 100 && <p className="text-sm">The first failed candidate run sends future traffic back to the previous graph.</p>}
      </>}
      <Label htmlFor="release-note">Release note</Label>
      <Input id="release-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <Button disabled={busy} onClick={() => change()}>Publish version {worker.version + 1}</Button>
    </CardContent></Card></div>;
}

/* ---------------- Knowledge ---------------- */
function KbToggle({ workerId, kbId, defaultOn }: { workerId: string; kbId: string; defaultOn: boolean }) {
  const [on, setOn] = useSetting<boolean>(`worker:${workerId}:kb:${kbId}`, defaultOn);
  return <Switch checked={on} onCheckedChange={(v) => { setOn(v); toast(v ? "Knowledge base attached" : "Knowledge base detached"); }} aria-label="Attach knowledge base" />;
}

export function KnowledgeTab({ worker }: { worker: Worker }) {
  const kbs = useApp((s) => s.knowledgeBases);
  return (
    <div className="grid gap-4 p-4 md:grid-cols-2 md:p-6">
      {kbs.map((kb) => (
        <Card key={kb.id} className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14.5px] font-semibold">{kb.name}</p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">{kb.description}</p>
            </div>
            <KbToggle workerId={worker.id} kbId={kb.id} defaultOn={kb.usedBy.includes(worker.name)} />
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {kb.sources.length === 0 && <p className="text-[12.5px] text-muted-foreground">No sources yet.</p>}
            {kb.sources.map((s) => (
              <div key={s.label} className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-[13px]">
                <AppLogo appId={s.appId} size={20} />
                <span className="flex-1 truncate">{s.label}</span>
                <span className="text-[12px] text-muted-foreground">{s.docs} docs</span>
                <Badge variant={s.status === "synced" ? "success" : s.status === "syncing" ? "info" : "danger"}>{s.status}</Badge>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-muted-foreground">
            {kb.docs} documents · {kb.chunks.toLocaleString("en-IN")} chunks · answers include citations
          </p>
        </Card>
      ))}
      <Link href="/knowledge" className="flex min-h-40 items-center justify-center rounded-xl border border-dashed border-border text-[13px] text-muted-foreground hover:border-primary/40 hover:text-foreground">
        + Create or manage knowledge bases
      </Link>
    </div>
  );
}

/* ---------------- Access ---------------- */
function ScopeSelect({ workerId, appId }: { workerId: string; appId: string }) {
  const [v, setV] = useSetting<string>(`worker:${workerId}:scope:${appId}`, "ws");
  return (
    <Select className="w-32" value={v} onChange={(e) => { setV(e.target.value); toast(`${appById[appId]?.name ?? appId} now uses ${e.target.value === "ws" ? "the workspace connection" : "each user's own login"}`); }} aria-label="Connection scope">
      <option value="ws">Workspace</option>
      <option value="user">Per-user</option>
    </Select>
  );
}

function PermSelect({ workerId, memberId, fallback }: { workerId: string; memberId: string; fallback: string }) {
  const [v, setV] = useSetting<string>(`worker:${workerId}:perm:${memberId}`, fallback);
  return (
    <Select className="w-32" value={v} onChange={(e) => { setV(e.target.value); toast.success("Permission updated"); }} aria-label="Permission">
      <option value="edit">Can edit</option>
      <option value="publish">Can publish</option>
      <option value="use">Can use</option>
      <option value="none">No access</option>
    </Select>
  );
}

export function AccessTab({ worker }: { worker: Worker }) {
  const members = useApp((s) => s.members);
  const policies = useApp((s) => s.policies);
  const connections = useApp((s) => s.connections);
  return (
    <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Connections used</CardTitle>
          <p className="text-[12px] text-muted-foreground">Least-privilege scopes. Tokens never reach the model or sandbox.</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {worker.apps.length === 0 && <p className="text-[13px] text-muted-foreground">This Worker doesn't use any apps yet. Add an App action step in Build.</p>}
          {worker.apps.map((a) => {
            const conn = connections.find((c) => c.appId === a);
            return (
              <div key={a} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                <AppLogo appId={a} size={26} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium">{appById[a]?.name ?? a}</p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {conn ? (conn.status === "healthy" ? "Connected" : `Connection ${conn.status}`) : <Link href="/integrations" className="text-warning hover:underline">Not connected — connect</Link>}
                  </p>
                </div>
                <ScopeSelect workerId={worker.id} appId={a} />
              </div>
            );
          })}
        </CardContent>
      </Card>
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Who can use & edit</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-3">
                <Avatar name={m.name} size={28} />
                <span className="flex-1 truncate text-[13px]">{m.name}</span>
                <PermSelect workerId={worker.id} memberId={m.id} fallback={m.name === worker.owner || m.role === "owner" ? "publish" : m.role === "builder" ? "edit" : "use"} />
              </div>
            ))}
            <div className="flex items-center gap-3 border-t border-border pt-3">
              <span className="flex size-7 items-center justify-center rounded-full bg-muted">
                <Users className="size-3.5" />
              </span>
              <span className="flex-1 text-[13px]">External users on {worker.channels.join(", ") || "channels"}</span>
              <Badge variant="outline">Chat only</Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Policies that apply</CardTitle>
            <Link href="/settings/policies" className="text-[12.5px] font-medium text-primary hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {policies.filter((p) => p.enabled).map((p) => (
              <div key={p.id} className="flex items-center gap-2 text-[13px]">
                <ShieldCheck className="size-4 text-primary" />
                <span className="flex-1">{p.name}</span>
                <Badge variant={p.effect === "deny" ? "danger" : p.effect === "approve" ? "warning" : "success"}>{p.effect}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- Settings ---------------- */
export function SettingsTab({ worker }: { worker: Worker }) {
  const router = useRouter();
  const updateWorker = useApp((s) => s.updateWorker);
  const setStatus = useApp((s) => s.setWorkerStatus);
  const duplicate = useApp((s) => s.duplicateWorker);
  const remove = useApp((s) => s.deleteWorker);
  const [persona, setPersona] = useSetting<string>(`worker:${worker.id}:persona`, "");
  const [cap, setCap] = useSetting<string>(`worker:${worker.id}:cap`, "2,50,000");
  const [maxSteps, setMaxSteps] = useSetting<string>(`worker:${worker.id}:maxSteps`, "40");
  const [retention, setRetention] = useSetting<string>(`worker:${worker.id}:retention`, "90");
  const [form, setForm] = useState({ name: worker.name, description: worker.description, emoji: worker.emoji, persona, cap, maxSteps, retention });
  const dirty = form.name !== worker.name || form.description !== worker.description || form.emoji !== worker.emoji || form.persona !== persona || form.cap !== cap || form.maxSteps !== maxSteps || form.retention !== retention;
  const paused = worker.status === "paused" || worker.status === "draft";

  const save = () => {
    if (!form.name.trim()) {
      toast.error("Name can't be empty");
      return;
    }
    updateWorker(worker.id, { name: form.name.trim(), description: form.description, emoji: form.emoji || worker.emoji });
    setPersona(form.persona);
    setCap(form.cap);
    setMaxSteps(form.maxSteps);
    setRetention(form.retention);
    toast.success("Settings saved");
  };

  return (
    <form
      className="mx-auto grid max-w-3xl gap-6 p-4 md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid grid-cols-[80px_1fr] gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="w-icon">Icon</Label>
              <IconPicker id="w-icon" value={form.emoji} color={worker.color} onChange={(emoji) => setForm({ ...form, emoji })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="w-name">Name</Label>
              <Input id="w-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="w-desc">Description</Label>
            <Textarea id="w-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="w-persona">Persona & tone</Label>
            <Textarea id="w-persona" rows={3} value={form.persona} onChange={(e) => setForm({ ...form, persona: e.target.value })} />
          </div>
          {((
            <div className="grid gap-1.5">
              <Label htmlFor="w-engine">How it runs</Label>
              <Select
                id="w-engine"
                value={worker.engine ?? "graph"}
                onChange={(e) => {
                  updateWorker(worker.id, { engine: e.target.value as "graph" | "agent" });
                  toast.success(e.target.value === "graph" ? "Runs the workflow step by step" : "Runs as an autonomous agent guided by the workflow");
                }}
              >
                <option value="graph">Workflow — every step runs exactly as built (recommended)</option>
                <option value="agent">Autonomous agent — the AI follows the workflow as guidance</option>
              </Select>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Limits & budget</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor="w-cap">Monthly credit cap</Label>
            <Input id="w-cap" value={form.cap} onChange={(e) => setForm({ ...form, cap: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="w-steps">Max steps per run</Label>
            <Input id="w-steps" inputMode="numeric" value={form.maxSteps} onChange={(e) => setForm({ ...form, maxSteps: e.target.value.replace(/\D/g, "") })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="w-ret">Data retention</Label>
            <Select id="w-ret" value={form.retention} onChange={(e) => setForm({ ...form, retention: e.target.value })}>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year</option>
            </Select>
          </div>
        </CardContent>
      </Card>
      <div className="sticky bottom-4 z-10 flex items-center justify-end gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-pop backdrop-blur">
        <span className="mr-auto text-[12.5px] text-muted-foreground">{dirty ? "Unsaved changes" : "All changes saved"}</span>
        <Button type="button" variant="ghost" disabled={!dirty} onClick={() => setForm({ name: worker.name, description: worker.description, emoji: worker.emoji, persona, cap, maxSteps, retention })}>
          Discard
        </Button>
        <Button type="submit" disabled={!dirty}>
          Save changes
        </Button>
      </div>
      <Card className="border-danger/40">
        <CardHeader>
          <CardTitle className="text-danger">Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setStatus(worker.id, paused ? "live" : "paused");
              toast(paused ? `${worker.name} is live` : `${worker.name} paused — triggers will queue`);
            }}
          >
            {paused ? <Play /> : <Pause />} {paused ? "Resume Worker" : "Pause Worker"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const id = duplicate(worker.id);
              if (id) {
                toast.success("Duplicated — opening the copy");
                router.push(`/workers/${id}`);
              }
            }}
          >
            <Copy /> Duplicate
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={async () => {
              if (await confirm({ title: `Delete “${worker.name}”?`, description: "Its workflow, versions and test cases will be permanently removed.", confirmLabel: "Delete Worker", danger: true })) {
                remove(worker.id);
                toast(`Deleted ${worker.name}`);
                router.push("/workers");
              }
            }}
          >
            <Trash2 /> Delete Worker
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}

/* ---------------- Overview ---------------- */
export function OverviewTab({ worker }: { worker: Worker }) {
  type Metrics = { runs: number; automated: number; failed: number; succeeded: number; reviewed: number; credits: number; hourly: { hour: number; count: number }[] };
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const connections = useApp(s => s.connections);
  const missing = worker.apps.filter(id => !["anvita", "sandbox", "web"].includes(id) && !connections.some(c => c.appId === id && c.status === "healthy"));
  useEffect(() => {
    let active = true;
    get<Metrics>(`/analytics/overview?days=30&workerId=${worker.id}`).then(result => {
      if (active) setMetrics(result);
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [worker.id, attempt]);
  if (error) return <div className="p-6"><LoadError message={error} onRetry={() => { setError(""); setMetrics(null); setAttempt((n) => n + 1); }} /></div>;
  if (!metrics)
    return (
      <div className="grid gap-4 p-4 md:p-6">
        <StatTilesSkeleton />
        <PanelSkeleton className="h-72" />
      </div>
    );
  const hourly = Array.from({ length: 24 }, (_, h) => ({ h: h + ":00", runs: metrics.hourly.find(row => row.hour === h)?.count ?? 0 }));
  const rate = (count: number) => metrics.runs ? Math.round(100 * count / metrics.runs) : 0;
  const auto = rate(metrics.automated);
  const outcomes = [
    { l: "Succeeded", v: rate(metrics.succeeded), icon: Check, tone: "success" as const },
    { l: "Required review", v: rate(metrics.reviewed), icon: ShieldCheck, tone: "primary" as const },
    { l: "Failed", v: rate(metrics.failed), icon: CircleX, tone: "danger" as const },
  ];
  return (
    <div className="grid gap-6 p-4 md:p-6">
      <section className="grid gap-2 rounded-xl border bg-card p-4 text-sm">
        <h2 className="font-semibold">{worker.name} · {worker.owner}</h2>
        <p>{worker.description || "Set responsibilities in Worker settings."}</p>
        <p className="text-muted-foreground">{worker.trigger} · {worker.nodes.filter(n => n.kind === "approval").length} review steps · {worker.nodes.filter(n => n.kind === "call_worker").length} delegated steps</p>
        {missing.length > 0 && <Link className="text-primary underline" href="/integrations">Connect {missing.map(id => appById[id]?.name ?? id).join(", ")}</Link>}
      </section>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Runs · 30d", metrics.runs.toLocaleString("en-IN")],
          ["Success", metrics.runs ? `${rate(metrics.succeeded)}%` : "—"],
          ["Automation", metrics.runs ? `${auto}%` : "—"],
          ["Avg. credits", metrics.runs ? (metrics.credits / metrics.runs).toFixed(1) : "—"],
          ["Est. hours saved", `${(metrics.automated * 0.2).toFixed(1)} h`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[12px] text-muted-foreground">{k}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      {metrics.runs === 0 ? (
        <EmptyState icon={<Coins />} title="No production runs yet" description={`Publish ${worker.name} from the Versions tab. Metrics appear after the first runs.`} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Runs by hour (IST)</CardTitle>
            </CardHeader>
            <CardContent className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourly}>
                  <XAxis dataKey="h" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} interval={3} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="runs" name="Runs" fill="var(--series-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Outcomes</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-[13px]">
              {outcomes.map((o) => (
                <div key={o.l}>
                  <div className="mb-1 flex items-center gap-2">
                    <o.icon className="size-3.5 text-muted-foreground" />
                    <span className="flex-1">{o.l}</span>
                    <span className="font-medium tabular-nums">{o.v}%</span>
                  </div>
                  <Progress value={o.v} tone={o.tone} />
                </div>
              ))}
              <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                <Coins className="size-3.5" /> ≈ ₹{(metrics.credits / metrics.runs * 0.045).toFixed(2)} per run in credits
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function IconPicker({ id, value, color, onChange }: { id: string; value: string; color: string; onChange: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = iconKey(value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={`Icon: ${iconFor(value).label}. Change icon`}
          className="flex h-10 w-full cursor-pointer items-center justify-center rounded-lg border border-input bg-background transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <WorkerIcon emoji={value} color={color} size={28} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[296px] p-3">
        <p className="mb-2 text-[12px] font-medium text-muted-foreground">Choose an icon</p>
        <div role="listbox" aria-label="Icons" className="grid max-h-64 grid-cols-7 gap-1.5 overflow-y-auto pr-0.5">
          {ICON_CHOICES.map((c) => (
            <button
              key={c.key}
              type="button"
              role="option"
              aria-selected={current === c.key}
              title={c.label}
              aria-label={c.label}
              onClick={() => {
                onChange(c.key);
                setOpen(false);
              }}
              className={cn(
                "flex size-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-muted",
                current === c.key && "bg-primary/10 ring-2 ring-primary",
              )}
            >
              <WorkerIcon emoji={c.key} color={color} size={26} />
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
