"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookOpen, Check, Download, Landmark, Loader2, MessageSquare, Search, ShieldCheck, Trash2 } from "lucide-react";
import { PageContainer } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { confirm } from "@/components/ui/confirm";
import { AppStack } from "@/components/brand/app-logo";
import { get, isLive, post } from "@/lib/api";
import { load } from "@/lib/backend";
import { cn } from "@/lib/utils";
import { useApp, useSetting } from "@/lib/store";
import { runAgent } from "@/lib/simulate";
import { workerFromDescription } from "@/components/workers/factory";
import { DEMO_PACKS, type Pack } from "@/lib/mock/packs";

/** What a demo-mode install created, so uninstall can remove exactly that. */
type Installed = Record<string, { workers: string[]; policies: string[]; kbs: string[] }>;

function useDemoInstalls(): [Installed, (v: Installed) => void] {
  const [raw, setRaw] = useSetting("marketplace.installed", "{}");
  let parsed: Installed = {};
  try {
    parsed = JSON.parse(raw) as Installed;
  } catch {
    parsed = {};
  }
  return [parsed, (v) => setRaw(JSON.stringify(v))];
}

export default function MarketplacePage() {
  const live = isLive();
  const router = useRouter();
  const [livePacks, setLivePacks] = useState<Pack[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("All");
  const [demoInstalled, setDemoInstalled] = useDemoInstalls();
  const owner = useApp((s) => s.profile.name);
  const workers = useApp((s) => s.workers);
  const createThread = useApp((s) => s.createThread);

  const reload = () => get<{ data: Pack[] }>("/packs").then((r) => setLivePacks(r.data), () => setLivePacks([]));
  useEffect(() => {
    if (live) void reload();
  }, [live]);

  const packs: Pack[] | null = live ? livePacks : DEMO_PACKS.map((p) => ({ ...p, installed: !!demoInstalled[p.id] }));
  const departments = useMemo(() => ["All", ...Array.from(new Set((packs ?? []).map((p) => p.department ?? "Other")))], [packs]);
  const needle = q.trim().toLowerCase();
  const visible = (packs ?? []).filter(
    (p) =>
      (dept === "All" || (p.department ?? "Other") === dept) &&
      (!needle ||
        [p.name, p.description, ...p.employees.map((e) => `${e.name} ${e.description}`), ...(p.frameworks ?? [])].some((t) => t.toLowerCase().includes(needle))),
  );

  const demoInstall = (p: Pack) => {
    const s = useApp.getState();
    const created: Installed[string] = { workers: [], policies: [], kbs: [] };
    for (const e of p.employees) {
      const w = workerFromDescription(e.description, owner);
      const named = { ...w, name: e.name, emoji: e.emoji || w.emoji, apps: e.apps.length ? e.apps : w.apps, interaction: e.interaction, status: "draft" as const };
      s.addWorker(named);
      created.workers.push(named.id);
    }
    for (const r of p.policyRules ?? []) {
      if (s.policies.some((x) => x.name === r.name)) continue;
      s.addPolicy({ name: r.name, appliesTo: r.appliesTo, condition: r.condition, effect: r.effect, approvers: r.approvers, enabled: true });
      created.policies.push(r.name);
    }
    for (const k of p.knowledge) {
      if (s.knowledgeBases.some((x) => x.name === k)) continue;
      created.kbs.push(s.addKnowledgeBase({ name: k, description: `Starter knowledge base from the ${p.name} pack. Add your documents.` }));
    }
    setDemoInstalled({ ...demoInstalled, [p.id]: created });
    toast.success(`${p.name} installed — ${created.workers.length} AI Employees added as drafts, ${created.kbs.length} knowledge bases, ${created.policies.length} policies`);
  };

  const demoUninstall = (p: Pack) => {
    const s = useApp.getState();
    const rec = demoInstalled[p.id];
    if (!rec) return;
    let removed = 0;
    let kept = 0;
    for (const id of rec.workers) {
      const w = s.workers.find((x) => x.id === id);
      if (!w) continue;
      if (w.status === "draft" && w.version === 0) {
        s.deleteWorker(id);
        removed++;
      } else kept++;
    }
    for (const name of rec.policies) {
      const pol = s.policies.find((x) => x.name === name);
      if (pol) s.removePolicy(pol.id);
    }
    for (const id of rec.kbs) {
      const kb = s.knowledgeBases.find((x) => x.id === id);
      if (kb && kb.docs === 0) s.removeKnowledgeBase(id);
    }
    const next = { ...demoInstalled };
    delete next[p.id];
    setDemoInstalled(next);
    toast(`${p.name} uninstalled — ${removed} drafts removed${kept ? `, ${kept} in use kept` : ""}`);
  };

  const act = async (p: Pack, action: "install" | "uninstall") => {
    if (action === "uninstall" && !(await confirm({ title: `Uninstall ${p.name}?`, description: "Draft Workers that were never published, untouched starter knowledge and the pack's policies are removed. Published Workers stay.", confirmLabel: "Uninstall", danger: true }))) return;
    if (!live) return action === "install" ? demoInstall(p) : demoUninstall(p);
    setBusy(p.id);
    try {
      const r = await post<{ workers: number; knowledge?: number; documents?: number; policies: number; keptWorkers?: number }>(`/packs/${p.id}/${action}`);
      if (action === "install") toast.success(`${p.name} installed — ${r.workers} AI Employees added as drafts${r.knowledge ? `, ${r.knowledge} knowledge bases` : ""}${r.policies ? `, ${r.policies} policies` : ""}`);
      else toast(`${p.name} uninstalled — ${r.workers} drafts removed${r.keptWorkers ? `, ${r.keptWorkers} in use kept` : ""}`);
      await Promise.all([reload(), load.workers(), load.workspace(), load.knowledge(), load.policies()]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const tryTask = (task: string) => {
    const id = createThread(task.length > 48 ? task.slice(0, 46) + "…" : task);
    void runAgent(id, task);
    router.push(`/chat/${id}`);
  };

  const installedCount = (packs ?? []).filter((p) => p.installed).length;

  return (
    <PageContainer>
      <PageHeader
        title="Marketplace"
        description="Install a whole department of AI Employees: ready-made Workers, the knowledge they use and their guardrails. Edit everything after installing."
        actions={installedCount > 0 ? <Badge variant="success" className="px-2 py-1 text-[12px]"><Check /> {installedCount} installed</Badge> : undefined}
      />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search departments, roles or regulations" className="pl-8" aria-label="Search marketplace" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          {departments.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDept(d)}
              className={cn("shrink-0 rounded-full border px-3 py-1 text-[12.5px] cursor-pointer", dept === d ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border text-muted-foreground hover:text-foreground")}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      {packs === null && <p className="mt-6 text-[13px] text-muted-foreground">Loading…</p>}
      {packs !== null && visible.length === 0 && <p className="mt-6 text-[13px] text-muted-foreground">No departments match. Try another search.</p>}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {visible.map((p) => {
          const expanded = open === p.id;
          const installedWorkers = demoInstalled[p.id]?.workers.filter((id) => workers.some((w) => w.id === id)).length;
          return (
            <Card key={p.id} className={cn("flex flex-col p-5", p.installed && "border-primary/40")} data-testid={`pack-${p.id}`}>
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-subtle text-2xl">{p.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
                    {p.name}
                    {p.installed && (
                      <Badge variant="success">
                        <Check /> Installed{!live && installedWorkers ? ` · ${installedWorkers} Workers` : ""}
                      </Badge>
                    )}
                  </p>
                  {p.department && <p className="text-[11.5px] uppercase tracking-wide text-muted-foreground">{p.department}</p>}
                  <p className="mt-1 text-[13px] text-muted-foreground">{p.description}</p>
                </div>
              </div>
              {(p.frameworks?.length ?? 0) > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.frameworks!.slice(0, expanded ? undefined : 3).map((f) => (
                    <Badge key={f} variant="info">
                      <Landmark /> {f}
                    </Badge>
                  ))}
                  {!expanded && p.frameworks!.length > 3 && <span className="text-[11.5px] text-muted-foreground">+{p.frameworks!.length - 3}</span>}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.employees.slice(0, expanded ? undefined : 4).map((e) => (
                  <Badge key={e.id} variant="outline" title={e.description}>
                    {e.emoji} {e.name}
                  </Badge>
                ))}
                {p.employees.length > 4 && !expanded && (
                  <button type="button" className="cursor-pointer text-[12px] text-primary hover:underline" onClick={() => setOpen(p.id)}>
                    +{p.employees.length - 4} more
                  </button>
                )}
              </div>
              {expanded && (
                <div className="mt-3 grid gap-4 border-t border-border pt-3 text-[12.5px]">
                  <div className="grid gap-2">
                    {p.employees.map((e) => (
                      <div key={e.id} className="flex items-start gap-2">
                        <span>{e.emoji}</span>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{e.name}</p>
                          <p className="text-muted-foreground">{e.description}</p>
                        </div>
                        <AppStack apps={e.apps} size={16} />
                      </div>
                    ))}
                  </div>
                  {(p.guardrails?.length ?? 0) > 0 && (
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 font-medium">
                        <ShieldCheck className="size-3.5 text-primary" /> Guardrails
                      </p>
                      <ul className="grid gap-1 text-muted-foreground">
                        {p.guardrails!.map((g) => (
                          <li key={g} className="flex gap-2">
                            <span className="mt-[7px] size-1 shrink-0 rounded-full bg-primary/70" />
                            {g}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(p.policyRules?.length ?? 0) > 0 || p.policies.length > 0 ? (
                    <p className="text-muted-foreground">
                      <span className="font-medium text-foreground">Policies added: </span>
                      {(p.policyRules?.map((r) => `${r.name} (${r.effect})`) ?? p.policies).join(" · ")}
                    </p>
                  ) : null}
                  {p.knowledge.length > 0 && (
                    <p className="flex items-start gap-1.5 text-muted-foreground">
                      <BookOpen className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        <span className="font-medium text-foreground">Starter knowledge: </span>
                        {p.knowledge.join(", ")}
                      </span>
                    </p>
                  )}
                  {(p.starterTasks?.length ?? 0) > 0 && (
                    <div>
                      <p className="mb-1.5 font-medium">Try in chat</p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.starterTasks!.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => tryTask(t)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-2.5 py-1 text-left text-[12px] transition-colors hover:border-primary/40 hover:bg-primary-soft cursor-pointer"
                          >
                            <MessageSquare className="size-3" /> {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {p.notes && <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-[12px] text-muted-foreground">{p.notes}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                <button type="button" className="cursor-pointer text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => setOpen(expanded ? null : p.id)}>
                  {expanded ? "Hide details" : `${p.employees.length} AI Employees · details`}
                </button>
                <div className="flex gap-2">
                  {p.installed && (
                    <>
                      <Button size="sm" variant="ghost" asChild>
                        <Link href="/workers">Open Workers</Link>
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => void act(p, "uninstall")} aria-label={`Uninstall ${p.name}`}>
                        <Trash2 />
                      </Button>
                    </>
                  )}
                  {!p.installed && (
                    <Button size="sm" disabled={busy !== null} onClick={() => void act(p, "install")} aria-label={`Install ${p.name}`}>
                      {busy === p.id ? <Loader2 className="animate-spin" /> : <Download />} Install
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </PageContainer>
  );
}
