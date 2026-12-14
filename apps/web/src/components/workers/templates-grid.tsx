"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { AppStack } from "@/components/brand/app-logo";
import { get, isLive } from "@/lib/api";
import { createWorkerVia } from "@/lib/backend";
import type { Template } from "@/lib/types";

function useTemplates(): Template[] {
  const [list, setList] = useState<Template[]>([]);
  useEffect(() => {
    get<{ data: Template[] }>("/templates").then((r) => setList(r.data), (err) => toast.error(err.message));
  }, []);
  return list;
}

export function TemplatesGrid() {
  const router = useRouter();
  const all = useTemplates();
  const [busy, setBusy] = useState<string | null>(null);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const cats = ["All", ...Array.from(new Set(all.map((t) => t.category))).sort()];
  const needle = q.trim().toLowerCase();
  const templates = all.filter((t) => (cat === "All" || t.category === cat) && (!needle || `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(needle)));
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
    </div>
    {templates.length === 0 && <p className="mt-6 text-[13px] text-muted-foreground">No templates match.</p>}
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
            {busy === t.id ? <Badge>Creating…</Badge> : t.popular && <Badge variant="saffron">Popular</Badge>}
          </div>
          <p className="mt-3 text-[14.5px] font-semibold">{t.name}</p>
          <p className="mt-1 flex-1 text-[13px] text-muted-foreground">{t.description}</p>
          <div className="mt-4 flex w-full items-center justify-between">
            <AppStack apps={t.apps} size={20} />
            <span className="text-[12px] text-muted-foreground">
              {t.category}
              {t.installs !== "new" ? ` · ${t.installs} installs` : ""}
            </span>
          </div>
        </button>
      ))}
    </div>
    </>
  );
}
