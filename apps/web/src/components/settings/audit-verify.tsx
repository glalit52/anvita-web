"use client";
import { useState } from "react";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { get } from "@/lib/api";
import { useApp } from "@/lib/store";
import { Button } from "@/components/ui/button";

interface ChainResult {
  ok: boolean;
  checked: number;
  brokenAt?: number;
}

/** Recomputes every hash in the workspace's audit chain on the server (GET /audit/verify). */
export function AuditChainCheck() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<(ChainResult & { at: Date }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const log = useApp((s) => s.log);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await get<ChainResult>("/audit/verify");
      setResult({ ...r, at: new Date() });
      log("audit.verified", r.ok ? `${r.checked} events intact` : `chain broken at event ${r.brokenAt}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tone = result ? (result.ok ? "border-success/40 bg-success-soft/60" : "border-danger/40 bg-danger-soft/60") : "border-border bg-card";
  const Icon = result && !result.ok ? ShieldAlert : ShieldCheck;

  return (
    <div data-testid="audit-chain" className={`mb-4 flex flex-wrap items-center gap-3 rounded-xl border p-4 ${tone}`}>
      <Icon className={`size-5 shrink-0 ${result ? (result.ok ? "text-success" : "text-danger") : "text-muted-foreground"}`} />
      <div className="min-w-0 flex-1 text-[13px]" role="status" aria-live="polite">
        {!result && !error && (
          <>
            <p className="font-medium">Check the audit chain</p>
            <p className="text-muted-foreground">Each event stores a hash of the one before it. The server recomputes all of them, so any edited or deleted event shows up.</p>
          </>
        )}
        {result?.ok && (
          <>
            <p className="font-medium">Chain intact</p>
            <p className="text-muted-foreground">
              All {result.checked.toLocaleString("en-IN")} {result.checked === 1 ? "event" : "events"} match their hashes · checked {result.at.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </>
        )}
        {result && !result.ok && (
          <>
            <p className="font-medium text-danger">Chain broken at event #{result.brokenAt}</p>
            <p className="text-muted-foreground">That event, or the one before it, no longer matches its recorded hash. Export the log and contact support before anything else changes.</p>
          </>
        )}
        {error && <p className="text-danger">Couldn’t check the chain: {error}</p>}
      </div>
      <Button variant="outline" size="sm" onClick={run} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} {result ? "Check again" : "Verify chain"}
      </Button>
    </div>
  );
}
