"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SettingRow } from "@/components/settings-section";
import { FormError } from "@/components/auth/auth-ui";
import { hardNavigate, ApiError, deleteAccount, get, supportSession } from "@/lib/api";
import { useApp } from "@/lib/store";

/** Profile → Danger zone: permanently delete my Medha account. */
export function DeleteAccountCard() {
  const router = useRouter();
  const email = useApp((s) => s.profile.email);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    get<{ security: { hasPassword: boolean } }>("/me").then((m) => setHasPassword(m.security.hasPassword), () => setHasPassword(true));
  }, []);

  if (hasPassword === null || supportSession()) return null;

  const close = () => {
    if (busy) return;
    setOpen(false);
    setValue("");
    setError(null);
  };

  const ready = hasPassword ? value.length > 0 : value.trim().toLowerCase() === email.toLowerCase();

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await deleteAccount(hasPassword ? { password: value } : { confirmEmail: value.trim() });
      useApp.setState({ liveReady: false });
      toast.success("Your account was deleted", {
        description: r.workspacesScheduledForDeletion.length
          ? `${r.workspacesScheduledForDeletion.join(", ")} will be deleted in 7 days. Write to support@anvita.ai to restore ${r.workspacesScheduledForDeletion.length === 1 ? "it" : "them"} before then.`
          : "You've been signed out everywhere.",
        duration: 10_000,
      });
      hardNavigate("/login");
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? "Too many attempts. Wait a minute and try again." : e instanceof Error ? e.message : "Couldn't delete your account");
      setBusy(false);
    }
  };

  return (
    <>
      <h3 className="mb-3 mt-8 text-[15px] font-semibold text-danger">Danger zone</h3>
      <Card className="border-danger/30">
        <SettingRow
          title="Delete account"
          description="Permanently delete your Medha account and sign out everywhere. You'll leave every workspace; a workspace where you're the only member is deleted too."
        >
          <Button size="sm" variant="outline" className="border-danger/40 text-danger hover:bg-danger/10 hover:text-danger" onClick={() => setOpen(true)}>
            <Trash2 /> Delete account
          </Button>
        </SettingRow>
      </Card>

      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription className="mt-1.5">This can&apos;t be undone. Before you continue:</DialogDescription>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] text-muted-foreground">
            <li>You&apos;ll be signed out on every device and removed from all your workspaces.</li>
            <li>Apps you connected with your own account (for example your Gmail) are disconnected, and your private memories are deleted.</li>
            <li>Chats, Workers and files you created stay with each workspace.</li>
            <li>If you&apos;re the only owner of a workspace that has other members, make someone else an owner first.</li>
          </ul>
          <form
            className="mt-5 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready) void submit();
            }}
          >
            {hasPassword ? (
              <div className="grid gap-1.5">
                <Label htmlFor="delete-password">Enter your password to confirm</Label>
                <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
                <Input id="delete-password" type="password" autoComplete="current-password" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
              </div>
            ) : (
              <div className="grid gap-1.5">
                <Label htmlFor="delete-email">
                  Type <span className="font-semibold text-foreground">{email}</span> to confirm
                </Label>
                <Input id="delete-email" type="email" autoComplete="off" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
              </div>
            )}
            {error && <FormError message={error} />}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" disabled={busy || !ready}>
                {busy && <Loader2 className="animate-spin" />} Delete my account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
