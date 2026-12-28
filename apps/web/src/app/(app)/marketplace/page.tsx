"use client";
import { WorkerIcon } from "@/components/ui/worker-icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Download, Loader2, Trash2 } from "lucide-react";
import { PageContainer } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { confirm } from "@/components/ui/confirm";
import { AppStack } from "@/components/brand/app-logo";
import { get, isLive, post } from "@/lib/api";
import { load } from "@/lib/backend";
import { cn } from "@/lib/utils";
import { CardGridSkeleton, LoadError } from "@/components/ui/skeleton";

interface Employee { id: string; name: string; emoji: string; color?: string; description: string; apps: string[]; interaction: string }
/** A pack has no colour of its own: use its first employee's. */
const e0 = (p: { employees: Employee[] }) => p.employees.find((e) => e.color)?.color;

interface Pack { id: string; name: string; emoji: string; description: string; notes: string | null; installed: boolean; employees: Employee[]; knowledge: string[]; policies: string[] }

export default function MarketplacePage() {
  const live = isLive();
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const reload = () =>
    get<{ data: Pack[] }>("/packs").then(
      (r) => {
        setPacks(r.data);
        setLoadError(null);
      },
      (e: Error) => {
        // Keep packs already on screen (a reload after install); only an empty page shows the error.
        setLoadError(e.message);
        setPacks((p) => p ?? []);
      },
    );
  useEffect(() => {
    void reload();
  }, [live]);

  const act = async (p: Pack, action: "install" | "uninstall") => {

    if (action === "uninstall" && !(await confirm({ title: `Uninstall ${p.name}?`, description: "Draft Workers that were never published, untouched starter knowledge and the pack's policies are removed. Published Workers stay.", confirmLabel: "Uninstall", danger: true }))) return;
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

  return (
    <PageContainer>
      <PageHeader title="Marketplace" description="Install a whole department of AI Employees: ready-made Workers, the knowledge they use and their guardrails. Edit everything after installing." />
      {packs === null && <CardGridSkeleton className="mt-6 gap-4 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-2" count={4} />}
      {loadError && packs?.length === 0 && (
        <LoadError
          className="mt-6"
          message={loadError}
          onRetry={() => {
            setPacks(null);
            setLoadError(null);
            void reload();
          }}
        />
      )}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {packs?.map((p) => (
          <Card key={p.id} className={cn("flex flex-col p-5", p.installed && "border-primary/40")} data-testid={`pack-${p.id}`}>
            <div className="flex items-start gap-3">
              <WorkerIcon emoji={p.emoji} color={e0(p)} size={44} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[15px] font-semibold">
                  {p.name}
                  {p.installed && (
                    <Badge variant="success">
                      <Check /> Installed
                    </Badge>
                  )}
                </p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">{p.description}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {p.employees.slice(0, open === p.id ? undefined : 4).map((e) => (
                <Badge key={e.id} variant="outline" title={e.description}>
                  <WorkerIcon emoji={e.emoji} color={e.color} size={16} className="-ml-0.5" /> {e.name}
                </Badge>
              ))}
              {p.employees.length > 4 && open !== p.id && (
                <button type="button" className="cursor-pointer text-[12px] text-primary hover:underline" onClick={() => setOpen(p.id)}>
                  +{p.employees.length - 4} more
                </button>
              )}
            </div>
            {open === p.id && live && (
              <div className="mt-3 grid gap-2 border-t border-border pt-3">
                {p.employees.map((e) => (
                  <div key={e.id} className="flex items-start gap-2 text-[12.5px]">
                    <WorkerIcon emoji={e.emoji} color={e.color} size={22} className="mt-px" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{e.name}</p>
                      <p className="text-muted-foreground">{e.description}</p>
                    </div>
                    <AppStack apps={e.apps} size={16} />
                  </div>
                ))}
                {(p.knowledge.length > 0 || p.policies.length > 0) && (
                  <p className="text-[12px] text-muted-foreground">
                    {p.knowledge.length > 0 && <>Knowledge: {p.knowledge.join(", ")}. </>}
                    {p.policies.length > 0 && <>Policies: {p.policies.join(", ")}.</>}
                  </p>
                )}
              </div>
            )}
            {p.notes && <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-[12px] text-muted-foreground">{p.notes}</p>}
            <div className="mt-auto flex items-center justify-between gap-2 pt-4">
              <button type="button" className="cursor-pointer text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => setOpen(open === p.id ? null : p.id)}>
                {open === p.id ? "Hide details" : `${p.employees.length} AI Employees · details`}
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
                  <Button size="sm" disabled={busy !== null} onClick={() => void act(p, "install")}>
                    {busy === p.id ? <Loader2 className="animate-spin" /> : <Download />} Install
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
