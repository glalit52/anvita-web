"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw, Send } from "lucide-react";
import { get, post } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ListSkeleton, LoadError } from "@/components/ui/skeleton";

export interface Delivery {
  id: string;
  event: string;
  status: "pending" | "delivered" | "failed";
  attempts: number;
  responseCode: number | null;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

const statusVariant = { delivered: "success", failed: "danger", pending: "warning" } as const;
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Recent deliveries to one endpoint (GET /webhooks/:id/deliveries), with a signed test ping (POST /webhooks/:id/test). */
export function WebhookDeliveriesDialog({ webhook, onOpenChange }: { webhook: { id: string; url: string } | null; onOpenChange: (open: boolean) => void }) {
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [polls, setPolls] = useState(0);
  const id = webhook?.id;

  const load = useCallback(async () => {
    if (!id) return;
    setRefreshing(true);
    try {
      const r = await get<{ data: Delivery[] }>(`/webhooks/${id}/deliveries`);
      setRows(r.data);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    setRows(null);
    setError(null);
    void load();
  }, [load]);

  // A queued delivery usually settles within seconds; refresh a few times while any is pending.
  const pending = rows?.some((d) => d.status === "pending");
  useEffect(() => {
    if (!pending || polls >= 10) return;
    const t = setTimeout(() => (setPolls((n) => n + 1), void load()), 2000);
    return () => clearTimeout(t);
  }, [pending, rows, polls, load]);

  const sendTest = async () => {
    if (!id) return;
    setSending(true);
    try {
      await post(`/webhooks/${id}/test`);
      toast.success("Test event queued");
      setPolls(0);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={!!webhook} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogTitle>Deliveries</DialogTitle>
        <DialogDescription className="mt-1 truncate font-mono text-[12px]">{webhook?.url}</DialogDescription>
        <div className="mt-4 flex items-center gap-2">
          <Button size="sm" onClick={sendTest} disabled={sending}>
            {sending ? <Loader2 className="animate-spin" /> : <Send />} Send test event
          </Button>
          <Button size="sm" variant="ghost" onClick={load} disabled={refreshing} aria-label="Refresh deliveries">
            <RefreshCw className={refreshing ? "animate-spin" : undefined} /> Refresh
          </Button>
          <span className="ml-auto text-[12px] text-muted-foreground">Last 100 · retried with backoff up to 8 times</span>
        </div>
        <div className="mt-3 max-h-[55vh] overflow-y-auto rounded-xl border border-border" data-testid="webhook-deliveries">
          {rows === null && !error && <ListSkeleton className="p-3" rows={3} dense avatar={false} label="Loading deliveries…" />}
          {rows === null && error && <LoadError compact message={error} onRetry={load} className="m-3" />}
          {rows?.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">Nothing sent yet. Send a test event to check the endpoint.</p>}
          {rows && rows.length > 0 && (
            <ul className="divide-y divide-border">
              {rows.map((d) => (
                <li key={d.id} data-testid="delivery-row" className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px]">
                  <Badge variant={statusVariant[d.status]} className="capitalize">
                    {d.status}
                  </Badge>
                  <span className="font-mono text-[12px]">{d.event}</span>
                  {d.responseCode !== null && <span className="font-mono text-[11.5px] text-muted-foreground">HTTP {d.responseCode}</span>}
                  <span className="text-[11.5px] text-muted-foreground">
                    {d.attempts} {d.attempts === 1 ? "attempt" : "attempts"}
                  </span>
                  <span className="ml-auto whitespace-nowrap text-[11.5px] text-muted-foreground">{when(d.createdAt)}</span>
                  {d.lastError && d.status !== "delivered" && <p className="w-full truncate text-[12px] text-danger" title={d.lastError}>{d.lastError}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
