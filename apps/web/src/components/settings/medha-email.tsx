"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, AtSign, CircleCheck, Copy, Loader2, Send, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { LoadError, Loading, Skeleton } from "@/components/ui/skeleton";
import { get, patch, post } from "@/lib/api";
import { useCan } from "@/lib/permissions";
import { useApp } from "@/lib/store";

/** GET /medha-email */
interface MedhaEmail {
  address: string;
  enabled: boolean;
  /** This Medha server receives mail for Medha addresses (inbound webhook configured). */
  inboundConfigured: boolean;
  /** This Medha server can send email, so Medha also answers by email. */
  emailConfigured: boolean;
}

/** POST /medha-email/test (202) */
interface TestResult {
  threadId: string;
  runId: string | null;
  address: string;
  replyByEmail: boolean;
}

/**
 * Medha's own email address for the workspace: people forward or CC it to hand Medha work, like a
 * teammate. Shown on Settings → Channels next to the other channels.
 */
export function MedhaEmailCard() {
  const [data, setData] = useState<MedhaEmail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const canManage = useCan("workspace:manage");
  const canTest = useCan("chat:write");
  const ready = useApp((s) => s.liveReady);

  const reload = useCallback(
    () =>
      get<MedhaEmail>("/medha-email").then(
        (r) => (setData(r), setError(null)),
        (e: Error) => setError(e.message || "Couldn't load Medha's email address"),
      ),
    [],
  );
  useEffect(() => {
    void reload();
  }, [reload]);

  const setEnabled = async (enabled: boolean) => {
    if (!data || saving) return;
    setSaving(true);
    try {
      const settings = await patch<Record<string, string | number | boolean>>("/workspace/settings", { "medhaEmail.enabled": enabled });
      useApp.setState({ settings });
      setData({ ...data, enabled });
      if (!enabled) setResult(null);
      toast.success(enabled ? "Medha's email is on" : "Medha's email is off", { description: enabled ? undefined : "Mail sent to the address is ignored until you turn it back on." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the change");
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    setResult(null);
    try {
      setResult(await post<TestResult>("/medha-email/test"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the test");
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="mb-6 overflow-hidden" data-testid="medha-email">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
        <AtSign className="size-4 text-muted-foreground" />
        <p className="text-[14px] font-semibold">Medha&apos;s email</p>
        {data && (
          <Badge variant={!data.enabled ? "default" : data.inboundConfigured ? "success" : "warning"}>
            {!data.enabled ? "Off" : data.inboundConfigured ? "Receiving mail" : "Not receiving yet"}
          </Badge>
        )}
        {data && canManage && (
          <Switch className="ml-auto" checked={data.enabled} disabled={saving} aria-label="Medha's email on" onCheckedChange={(v) => void setEnabled(v)} />
        )}
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground">Forward or CC this address to hand Medha work by email. It works as the teammate who sent it and replies to them.</p>
        {!data && !error && (
          <Loading className="mt-3 flex gap-2" label="Loading Medha's email address…">
            <Skeleton className="h-9 flex-1 rounded-lg" />
            <Skeleton className="size-9 rounded-lg" />
          </Loading>
        )}
        {error && !data && <LoadError compact className="mt-3" message={error} onRetry={() => void reload()} />}
        {data && (
          <>
            <div className="mt-3 flex gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-2.5 py-2 font-mono text-[12.5px]" title={data.address} data-testid="medha-email-address">
                {data.address}
              </code>
              <Button
                size="icon"
                variant="outline"
                aria-label="Copy Medha's email address"
                onClick={() => {
                  if (!navigator.clipboard) return void toast.error("Copying isn't available in this browser — select the address instead.");
                  navigator.clipboard.writeText(data.address).then(
                    () => toast.success("Address copied"),
                    () => toast.error("Couldn't copy — select the address instead."),
                  );
                }}
              >
                <Copy />
              </Button>
            </div>
            {data.enabled && !data.inboundConfigured && (
              <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-warning">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                This Medha server isn&apos;t set up to receive email yet, so mail to this address won&apos;t arrive. You can still send a test.
              </p>
            )}
            {data.enabled && !data.emailConfigured && <p className="mt-2 text-[12.5px] text-muted-foreground">Email sending isn&apos;t set up on this server, so Medha&apos;s answers appear in Chat only.</p>}
            {!data.enabled && <p className="mt-2 text-[12.5px] text-muted-foreground">Off: mail to this address is ignored.{canManage ? " Turn it on with the switch above." : " An admin can turn it on."}</p>}
            {canTest && data.enabled && (
              <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
                <p className="flex-1 text-[12.5px] text-muted-foreground">Send a test as if you had emailed Medha. It opens a conversation in Chat{data.emailConfigured ? " and the answer is emailed to you" : ""}.</p>
                <Button size="sm" variant="outline" disabled={testing || !ready} onClick={() => void sendTest()} data-testid="medha-email-test">
                  {testing ? <Loader2 className="animate-spin" /> : <Send />} Send test
                </Button>
              </div>
            )}
            {result && (
              <div role="status" className="mt-3 flex flex-col gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-2.5 text-[12.5px] sm:flex-row sm:items-center" data-testid="medha-email-result">
                <CircleCheck className="size-4 shrink-0 text-success" />
                <span className="flex-1">
                  Test received. Medha is answering in Chat{result.replyByEmail ? " and will email the reply to you" : ""}.
                </span>
                <Link href={`/chat/${result.threadId}`} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                  Open conversation <ArrowRight className="size-3.5" />
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
