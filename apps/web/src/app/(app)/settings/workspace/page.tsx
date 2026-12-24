"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Loader2, LogOut, RotateCcw, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ask, confirm } from "@/components/ui/confirm";
import { SectionHeader, SettingRow } from "@/components/settings-section";
import { del, downloadWorkspaceExport, get, post, supportSession, switchWorkspace } from "@/lib/api";
import { load } from "@/lib/backend";
import { useApp, type WorkspaceLifecycle } from "@/lib/store";
import { LoadError, Loading, SettingRowsSkeleton, Skeleton } from "@/components/ui/skeleton";

interface WorkspaceDetails {
  id: string;
  name: string;
  slug: string;
  plan: string;
  region: string;
  members: number;
  role: string;
  lifecycle?: WorkspaceLifecycle;
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

/** Settings → Workspace: overview, data export, leaving, and deleting the workspace. */
export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const [ws, setWs] = useState<WorkspaceDetails | null>(null);
  const [busy, setBusy] = useState<"export" | "leave" | "delete" | "cancel" | null>(null);
  const readOnlySupport = typeof window !== "undefined" && !!supportSession();

  const refresh = useCallback(async () => {
    const w = await get<WorkspaceDetails>("/workspace");
    setWs(w);
    void load.workspace().catch(() => {});
  }, []);

  const [loadError, setLoadError] = useState<string | null>(null);
  const firstLoad = useCallback(() => {
    setLoadError(null);
    refresh().catch((e: Error) => setLoadError(e.message));
  }, [refresh]);
  useEffect(firstLoad, [firstLoad]);

  if (!ws) {
    if (loadError) return <LoadError message={loadError} onRetry={firstLoad} />;
    return (
      // Same shape as the loaded page: header, workspace card, "Your data", "Danger zone".
      <Loading label="Loading workspace…">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-2 h-3.5 w-80 max-w-full" />
        <SettingRowsSkeleton rows={2} className="mt-5" />
        <Skeleton className="mb-3 mt-8 h-4 w-24" />
        <SettingRowsSkeleton rows={1} />
        <Skeleton className="mb-3 mt-8 h-4 w-28" />
        <SettingRowsSkeleton rows={2} />
      </Loading>
    );
  }

  const isOwner = ws.role === "owner";
  const isAdmin = isOwner || ws.role === "admin";
  const pending = ws.lifecycle?.status === "pending_deletion";

  const exportData = async () => {
    setBusy("export");
    try {
      await downloadWorkspaceExport(ws.slug);
      toast.success("Export downloaded", { description: "A JSON file with your workspace's chats, Workers, knowledge, members and audit log. Credentials and secrets aren't included." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't export the workspace");
    } finally {
      setBusy(null);
    }
  };

  const leave = async () => {
    const ok = await confirm({
      title: `Leave ${ws.name}?`,
      description: "You'll lose access to its chats, Workers and approvals. Apps you connected with your own account are disconnected here. An admin can invite you back.",
      confirmLabel: "Leave workspace",
      danger: true,
    });
    if (!ok) return;
    setBusy("leave");
    try {
      await post("/workspace/leave");
      // Drop the left workspace first: the API rejects requests that still name it.
      switchWorkspace(null);
      const me = await get<{ workspaces: { id: string; name: string }[] }>("/me");
      const next = me.workspaces.find((w) => w.id !== ws.id);
      switchWorkspace(next?.id ?? null);
      toast.success(`You left ${ws.name}`, { description: next ? `Switched to ${next.name}.` : "Create or join a workspace to continue." });
      // A full load so every cached slice comes from the next workspace.
      window.location.assign(next ? "/home" : "/onboarding");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't leave the workspace");
      setBusy(null);
    }
  };

  const scheduleDeletion = async () => {
    const typed = await ask({
      title: `Delete ${ws.name}?`,
      description: `The workspace turns read-only now and everything in it (chats, Workers, knowledge, connections, files and the audit log) is permanently deleted after 7 days. Any owner can cancel until then. A paid plan is set not to renew. Download an export first if you need a copy.`,
      confirmLabel: "Delete workspace",
      danger: true,
      input: { label: `Type ${ws.name} to confirm`, placeholder: ws.name, mustEqual: ws.name },
    });
    if (typed === null) return;
    setBusy("delete");
    try {
      const r = await post<{ deletionScheduledAt: string; billingCancelled: boolean }>("/workspace/deletion", { confirmName: typed });
      toast.success(`${ws.name} will be deleted on ${longDate(r.deletionScheduledAt)}`, { description: r.billingCancelled ? "Your plan won't renew. Owners can cancel the deletion until then." : "Owners can cancel the deletion until then." });
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't schedule the deletion");
    } finally {
      setBusy(null);
    }
  };

  const cancelDeletion = async () => {
    setBusy("cancel");
    try {
      await del("/workspace/deletion");
      toast.success("Deletion cancelled", { description: `${ws.name} is back to normal. If your plan was set not to renew, resume it in Billing.` });
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't cancel the deletion");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <SectionHeader title="Workspace" description="Your workspace's data, and what happens when you leave or delete it." />

      <Card>
        <SettingRow title="Workspace" description="Plan, data region and team size.">
          <div className="text-right text-[13px]">
            <p className="font-medium">{ws.name}</p>
            <p className="text-muted-foreground">
              <span className="capitalize">{ws.plan}</span> · {ws.region} · {ws.members} member{ws.members === 1 ? "" : "s"}
            </p>
          </div>
        </SettingRow>
        <SettingRow title="Your role" description="What you can do here is set by your role. Owners and admins manage settings.">
          <span className="rounded-full bg-muted px-2.5 py-1 text-[12px] font-medium capitalize">{ws.role}</span>
        </SettingRow>
      </Card>

      {isAdmin && (
        <>
          <h3 className="mb-3 mt-8 text-[15px] font-semibold">Your data</h3>
          <Card>
            <SettingRow
              title="Export workspace data"
              description="Download a JSON file of members, Workers and their versions, chats, knowledge, memories, policies, approvals, run history and the audit log. Credentials, API keys and passwords are never included."
            >
              <Button size="sm" variant="outline" onClick={() => void exportData()} disabled={busy !== null}>
                {busy === "export" ? <Loader2 className="animate-spin" /> : <Download />} Export data
              </Button>
            </SettingRow>
          </Card>
        </>
      )}

      {!readOnlySupport && (
        <>
          <h3 className="mb-3 mt-8 text-[15px] font-semibold text-danger">Danger zone</h3>
          <Card className="border-danger/30">
            <SettingRow
              title="Leave workspace"
              description={isOwner ? "Owners can leave once another member is an owner. If you're the only member, delete the workspace instead." : "Remove yourself from this workspace. An admin can invite you back later."}
            >
              <Button size="sm" variant="outline" onClick={() => void leave()} disabled={busy !== null}>
                {busy === "leave" ? <Loader2 className="animate-spin" /> : <LogOut />} Leave
              </Button>
            </SettingRow>

            {isOwner && !pending && (
              <SettingRow title="Delete workspace" description="Read-only at once, then permanently deleted after 7 days. Any owner can cancel during that time.">
                <Button size="sm" variant="outline" className="border-danger/40 text-danger hover:bg-danger/10 hover:text-danger" onClick={() => void scheduleDeletion()} disabled={busy !== null}>
                  {busy === "delete" ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete workspace
                </Button>
              </SettingRow>
            )}

            {pending && (
              <SettingRow
                title="Scheduled for deletion"
                description={
                  ws.lifecycle?.deletionScheduledAt
                    ? `Everything in this workspace will be permanently deleted on ${longDate(ws.lifecycle.deletionScheduledAt)}. It's read-only until then.`
                    : "This workspace is read-only and will be deleted."
                }
              >
                {isOwner && ws.lifecycle?.deletionCancellable ? (
                  <Button size="sm" onClick={() => void cancelDeletion()} disabled={busy !== null}>
                    {busy === "cancel" ? <Loader2 className="animate-spin" /> : <RotateCcw />} Cancel deletion
                  </Button>
                ) : (
                  <span className="text-[12.5px] text-muted-foreground">{ws.lifecycle?.deletionCancellable ? "Ask an owner to cancel it." : "Contact support@anvita.ai to restore it."}</span>
                )}
              </SettingRow>
            )}
          </Card>
        </>
      )}
    </>
  );
}
