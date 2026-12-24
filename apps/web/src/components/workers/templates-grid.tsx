"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { AppStack } from "@/components/brand/app-logo";
import { get } from "@/lib/api";
import { createWorkerVia } from "@/lib/backend";
import { useApp } from "@/lib/store";
import { appById } from "@/lib/apps";
import type { Template } from "@/lib/types";
import { CardGridSkeleton, LoadError } from "@/components/ui/skeleton";

export function useTemplates() {
  const [list, setList] = useState<Template[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    get<{ data: Template[] }>("/templates").then(
      r => { if (active) setList(r.data); },
      err => { if (active) setError(err.message); },
    );
    return () => { active = false; };
  }, [attempt]);
  return { list, error, retry: () => { setError(""); setAttempt(n => n + 1); } };
}

export function TemplatesGrid() {
  const catalog = useTemplates();
  return <TemplateCatalog {...catalog} />;
}

export function TemplateCatalog({ list, error, retry }: ReturnType<typeof useTemplates>) {
  const router = useRouter();
  const all = list ?? [];
  const connections = useApp(s => s.connections);
  const loaded = useApp(s => s.liveReady);
  const [connectedOnly, setConnectedOnly] = useState(false);
  const healthy = new Set(connections.filter(c => c.status === "healthy" && c.mode === "live").map(c => c.appId));
  const missing = (t: Template) => t.apps.filter(id => !["web", "sandbox", "anvita"].includes(id) && !healthy.has(id));
  const [busy, setBusy] = useState<string | null>(null);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const cats = ["All", ...Array.from(new Set(all.map((t) => t.category))).sort()];
  const needle = q.trim().toLowerCase();
  const templates = all.filter((t) => (!connectedOnly || (loaded && missing(t).length === 0)) && (cat === "All" || t.category === cat) && (!needle || `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(needle)));
  return (
    <>
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search AI Employees — e.g. GST, payroll, phishing" aria-label="Search templates" className="h-9 w-full rounded-lg border border-input bg-card px-3 text-[13px] sm:w-72" />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Department">
        {cats.map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className="cursor-pointer">
            <Badge variant={cat === c ? "primary" : "outline"}>
              {c}
              {c !== "All" ? ` ${all.filter((t) => t.category === c).length}` : ""}
            </Badge>
          </button>
        ))}
      </div>
      <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" disabled={!loaded} checked={connectedOnly} onChange={e => setConnectedOnly(e.target.checked)} /> Only templates with connected apps</label>
    </div>
    {error && <LoadError className="mt-5" message={error} onRetry={retry} />}
    {!list && !error && <CardGridSkeleton className="mt-4 gap-4" count={6} />}
    {list && templates.length === 0 && <p className="mt-6 text-[13px] text-muted-foreground">No templates match.</p>}
    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {templates.map((t) => (
        <button
          key={t.id}
          disabled={!!busy}
          onClick={async () => {
            setBusy(t.id);
            try {
              const id = await createWorkerVia({ from: "template", templateId: t.id });
              toast.success(`“${t.name}” created from template — connect its apps, then use Test run`);
              router.push(`/workers/${id}?template=${t.id}`);
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setBusy(null);
            }
          }}
          className="group flex flex-col rounded-2xl border border-border bg-card p-5 text-left transition-all hover:border-primary/30 hover:shadow-soft cursor-pointer disabled:opacity-60"
        >
          <div className="flex w-full items-start justify-between">
            <span className="flex size-10 items-center justify-center rounded-xl text-xl" style={{ background: t.color + "1f" }}>
              {t.emoji}
            </span>
            {busy === t.id ? <Badge>Creating…</Badge> : null}
          </div>
          <p className="mt-3 text-[14.5px] font-semibold">{t.name}</p>
          <p className="mt-1 flex-1 text-[13px] text-muted-foreground">{t.description}</p>
          <div className="mt-4 flex w-full items-center justify-between">
            <AppStack apps={t.apps} size={20} />
            <span className="text-[12px] text-muted-foreground">
              {t.category}
              
            </span>
          </div>
          {loaded && <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">{missing(t).length ? "Connection needed: " + missing(t).map(id => appById[id]?.name ?? id).join(", ") : t.apps.some(id => healthy.has(id)) ? "Required apps connected" : "No external connection required"}</p>}
        </button>
      ))}
    </div>
    </>
  );
}
