"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, OctagonPause, Play, RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ask, confirm } from "@/components/ui/confirm";
import { get, post } from "@/lib/api";
import { rel } from "@/lib/backend";
import { useCan } from "@/lib/permissions";
import { useApp } from "@/lib/store";

/** GET /connections/pause: the workspace's own "pause every connected app" switch. */
interface PauseStatus {
  paused: boolean;
  since: string | null;
  reason: string | null;
  by: string | null;
}

const fullDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Pause status for the Integrations page. Reloads when the API announces a change over the live
 * event stream (someone else paused or resumed), via the kill-switch key in workspace settings.
 */
export function useIntegrationPause() {
  const [status, setStatus] = useState<PauseStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const marker = useApp((s) => s.settings["integrations.killSwitch"]);
  const reload = useCallback(
    () =>
      get<PauseStatus>("/connections/pause").then(
        (r) => (setStatus(r), setError(null)),
        (e: Error) => setError(e.message || "Couldn't check whether connected apps are paused"),
      ),
    [],
  );
  useEffect(() => {
    void reload();
  }, [reload, marker]);
  return { status, error, reload, setStatus };
}

type Pause = ReturnType<typeof useIntegrationPause>;

/** Emergency stop for people who can manage connections (builders and up). Shown only while apps are running. */
export function PauseAllButton({ pause }: { pause: Pause }) {
  const canWrite = useCan("connections:write");
  const [busy, setBusy] = useState(false);
  if (!canWrite || !pause.status || pause.status.paused) return null;
  const run = async () => {
    const reason = await ask({
      title: "Pause every connected app?",
      description: "For emergencies such as a leaked token or a breached provider. Medha and every Worker immediately stop using all connected apps, MCP servers and custom APIs until someone resumes them. Slack, Teams and other channels keep working.",
      confirmLabel: "Pause all apps",
      danger: true,
      input: { label: "Reason (shown to your team and kept in the audit log)", placeholder: "e.g. HubSpot token may have leaked", minLength: 3 },
    });
    if (!reason) return;
    setBusy(true);
    try {
      pause.setStatus(await post<PauseStatus>("/connections/pause-all", { reason }));
      toast.success("Every connected app is paused", { description: "Admins were notified. Resume them here when it's safe." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't pause connected apps");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant="outline" className="text-danger hover:text-danger" disabled={busy} onClick={() => void run()} data-testid="pause-all">
      {busy ? <Loader2 className="animate-spin" /> : <OctagonPause />} Pause all apps
    </Button>
  );
}

/** Banner while connected apps are paused (who, when, why), with Resume for people who can manage connections. */
export function PauseBanner({ pause }: { pause: Pause }) {
  const canWrite = useCan("connections:write");
  const [busy, setBusy] = useState(false);
  const { status, error } = pause;

  if (error && !status)
    return (
      <div role="alert" className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-warning/30 bg-warning-soft px-4 py-2.5 text-[13px] text-warning">
        <TriangleAlert className="size-4 shrink-0" />
        <span className="min-w-0 flex-1">Couldn&apos;t check whether connected apps are paused: {error}</span>
        <Button size="sm" variant="ghost" onClick={() => void pause.reload()}>
          <RotateCw /> Retry
        </Button>
      </div>
    );
  if (!status?.paused) return null;

  const resume = async () => {
    if (!(await confirm({ title: "Resume every connected app?", description: "Medha and Workers can use connected apps, MCP servers and custom APIs again. Admins are notified.", confirmLabel: "Resume all" }))) return;
    setBusy(true);
    try {
      await post("/connections/resume-all");
      pause.setStatus({ paused: false, since: null, reason: null, by: null });
      toast.success("Connected apps resumed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't resume connected apps");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="alert" className="mt-6 flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3.5 sm:flex-row sm:items-center" data-testid="integrations-paused">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-danger text-white">
        <OctagonPause className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-danger">Every connected app is paused</p>
        <p className="mt-0.5 text-[12.5px] text-foreground/80">Medha and Workers can&apos;t use connected apps, MCP servers or custom APIs until {canWrite ? "you resume them" : "someone who manages integrations resumes them"}. Slack, Teams and other channels keep working.</p>
        <p className="mt-1 break-words text-[12px] text-muted-foreground">
          {status.by ? `Paused by ${status.by}` : "Paused"}
          {status.since && (
            <>
              {" · "}
              <time dateTime={status.since} title={fullDate(status.since)}>
                {rel(status.since)}
              </time>
            </>
          )}
          {status.reason && ` · Reason: ${status.reason}`}
        </p>
      </div>
      {canWrite && (
        <Button size="sm" className="self-start sm:self-center" disabled={busy} onClick={() => void resume()} data-testid="resume-all">
          {busy ? <Loader2 className="animate-spin" /> : <Play />} Resume all
        </Button>
      )}
    </div>
  );
}
