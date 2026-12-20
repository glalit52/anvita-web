"use client";
import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, OctagonX, RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/input";
import { confirm } from "@/components/ui/confirm";
import { AppLogo } from "@/components/brand/app-logo";
import { appById } from "@/lib/mock/apps";
import { useApp, useSetting } from "@/lib/store";
import { Switch } from "@/components/ui/switch";
import { credentialAgeDays, useKillSwitch } from "@/lib/killswitch";
import { cn } from "@/lib/utils";
import { isLive } from "@/lib/api";

const ROTATE_AFTER_DAYS = 90;

export function IntegrationSecurityPanel({ onReconnect }: { onReconnect: (appId: string) => void }) {
  const connections = useApp((s) => s.connections);
  const role = useApp((s) => s.workspaceInfo.role);
  const ks = useKillSwitch();
  const [rotatedRaw, setRotatedRaw] = useSetting("integrations.rotated", "{}");
  const [mcpReview, setMcpReview] = useSetting("integrations.mcpReview", true);
  const [engaging, setEngaging] = useState(false);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  let rotated: Record<string, string> = {};
  try {
    rotated = JSON.parse(rotatedRaw) as Record<string, string>;
  } catch {
    rotated = {};
  }
  // Demo mode has no roles (the demo user owns the workspace); live mode uses the member's real role.
  const canManage = !isLive() || role === "owner" || role === "admin";
  const creds = connections
    .filter((c) => !["web", "sandbox"].includes(c.appId))
    .map((c) => ({ c, age: credentialAgeDays(c.appId, rotated[c.appId]) }))
    .sort((a, b) => b.age - a.age);
  const stale = creds.filter((x) => x.age > ROTATE_AFTER_DAYS).length;

  const engage = async () => {
    setBusy(true);
    try {
      await ks.engage(why.trim());
      toast.error("All integrations paused — Medha and Workers can't use connected apps until you release them");
      setEngaging(false);
      setWhy("");
    } catch (e) {
      toast.error(`The server didn't confirm the pause: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const release = async () => {
    if (!(await confirm({ title: "Release the kill switch?", description: "Medha and Workers can use connected apps again. Make sure leaked credentials were rotated first.", confirmLabel: "Release" }))) return;
    try {
      await ks.release();
      toast.success("Integrations resumed");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const rotate = (appId: string) => {
    setRotatedRaw(JSON.stringify({ ...rotated, [appId]: new Date().toISOString() }));
    useApp.getState().log("connection.rotated", appId);
    onReconnect(appId);
  };

  return (
    <Card className={cn("mt-6 overflow-hidden", ks.engaged && "border-danger/50")} data-testid="integration-security">
      <div className={cn("flex flex-wrap items-start gap-3 p-4", ks.engaged ? "bg-danger-soft" : "bg-subtle")}>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", ks.engaged ? "bg-danger text-white" : "bg-primary-soft text-primary")}>
          {ks.engaged ? <ShieldAlert className="size-5" /> : <ShieldCheck className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">{ks.engaged ? "Kill switch engaged — all integrations paused" : "Integration security"}</p>
          <p className="text-[12.5px] text-muted-foreground">
            {ks.engaged
              ? `Paused by ${ks.by || "an admin"} ${ks.since ? new Date(ks.since).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""}${ks.reason ? ` — “${ks.reason}”` : ""}. Medha and Workers can't read from or act in any connected app.`
              : "If a credential leaks or an integration provider is breached, cut every connection off at once. Credentials stay encrypted and are never shown to the model."}
          </p>
        </div>
        {canManage &&
          (ks.engaged ? (
            <Button variant="outline" onClick={() => void release()}>
              Release
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setEngaging(true)}>
              <OctagonX /> Pause all integrations
            </Button>
          ))}
      </div>
      <div className="border-t border-border px-4 py-3">
        <div className="flex items-center gap-2 text-[13px] font-medium">
          <KeyRound className="size-4 text-muted-foreground" /> Credential health
          {stale > 0 ? <Badge variant="warning">{stale} older than {ROTATE_AFTER_DAYS} days</Badge> : <Badge variant="success">All rotated within {ROTATE_AFTER_DAYS} days</Badge>}
        </div>
        <div className="mt-2 grid gap-1 sm:grid-cols-2">
          {creds.slice(0, 8).map(({ c, age }) => (
            <div key={c.appId} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[12.5px]">
              <AppLogo appId={c.appId} size={20} />
              <span className="min-w-0 flex-1 truncate">
                {appById[c.appId]?.name ?? c.appId}
                <span className="text-muted-foreground"> · {c.scope} · {c.connectedBy}</span>
              </span>
              <span className={cn("tabular-nums", age > ROTATE_AFTER_DAYS ? "font-medium text-warning" : "text-muted-foreground")}>{age} d</span>
              {canManage && age > ROTATE_AFTER_DAYS && (
                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => rotate(c.appId)} aria-label={`Rotate ${appById[c.appId]?.name ?? c.appId} credential`}>
                  <RotateCcw /> Rotate
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium">Admins review new MCP servers and custom APIs</p>
          <p className="text-[12px] text-muted-foreground">
            {isLive() ? "Needs the backend to hold new servers for review — coming soon." : "A server someone adds stays off until an owner or admin approves it. Stops unvetted tools reaching Medha."}
          </p>
        </div>
        <Switch checked={!isLive() && mcpReview} disabled={!canManage || isLive()} onCheckedChange={(v) => { setMcpReview(v); useApp.getState().log("policy.mcp_review", v ? "on" : "off"); }} aria-label="Require admin review for new MCP servers" />
      </div>
      <Dialog open={engaging} onOpenChange={setEngaging}>
        <DialogContent>
          <DialogTitle className="flex items-center gap-2 text-danger">
            <OctagonX className="size-5" /> Pause all integrations?
          </DialogTitle>
          <DialogDescription className="mt-1">Every connected app is cut off right away. Running tasks and Workers stop at their next app step and wait. Everyone in the workspace sees a banner until you release it.</DialogDescription>
          <div className="mt-4 grid gap-1.5">
            <Label htmlFor="ks-reason">Reason (shown in the banner and the audit log)</Label>
            <Textarea id="ks-reason" rows={3} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Integration provider reported a breach; rotating keys" />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEngaging(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={!why.trim() || busy} onClick={() => void engage()}>
              Pause everything
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
