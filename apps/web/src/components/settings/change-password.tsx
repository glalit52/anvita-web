"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Loader2, Mail } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SettingRow } from "@/components/settings-section";
import { FormError, PasswordMeter } from "@/components/auth/auth-ui";
import { ApiError, changePassword, get, requestPasswordReset, supportSession } from "@/lib/api";
import { useApp } from "@/lib/store";

const empty = { current: "", next: "", confirm: "" };

/** Change the sign-in password, or (for SSO-only accounts) get an emailed link to set one. */
export function ChangePasswordCard() {
  const email = useApp((s) => s.profile.email);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mailing, setMailing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    get<{ security: { hasPassword: boolean } }>("/me").then((m) => setHasPassword(m.security.hasPassword), () => setHasPassword(true));
  }, []);

  if (hasPassword === null || supportSession()) return null;

  const close = () => {
    setOpen(false);
    setForm(empty);
    setShow(false);
    setError(null);
  };

  const mismatch = form.confirm.length > 0 && form.confirm !== form.next;
  const ready = form.current.length > 0 && form.next.length >= 10 && form.next === form.confirm;

  const submit = async () => {
    if (form.next === form.current) return setError("Choose a password different from your current one.");
    setBusy(true);
    setError(null);
    try {
      const others = await changePassword(form.current, form.next);
      toast.success("Password updated", { description: others > 0 ? `Signed out ${others} other device${others === 1 ? "" : "s"}. You're still signed in here.` : "You're still signed in on this device." });
      close();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? "Too many attempts. Wait a minute and try again." : e instanceof Error ? e.message : "Couldn't update your password");
    } finally {
      setBusy(false);
    }
  };

  const emailLink = async () => {
    if (!email) return;
    setMailing(true);
    try {
      const r = await requestPasswordReset(email);
      if (r.delivery === "unavailable") toast.error("Email isn't set up on this server", { description: "A reset link can't be sent. Ask your workspace admin for help." });
      else toast.success("Check your inbox", { description: `We sent a link to ${email}. It expires in ${r.expiresInMinutes} minutes.` });
    } catch (e) {
      toast.error(e instanceof ApiError && e.status === 429 ? "Too many attempts. Wait a minute and try again." : e instanceof Error ? e.message : "Couldn't send the email");
    } finally {
      setMailing(false);
    }
  };

  return (
    <>
      <h3 className="mb-3 mt-8 text-[15px] font-semibold">Password</h3>
      <Card>
        {!hasPassword ? (
          <SettingRow title="Sign-in password" description="You sign in with Google or Microsoft, so there's no Medha password yet. Set one to also sign in with your email.">
            <Button size="sm" variant="outline" onClick={() => void emailLink()} disabled={mailing || !email}>
              {mailing ? <Loader2 className="animate-spin" /> : <Mail />} Email me a link
            </Button>
          </SettingRow>
        ) : (
          <SettingRow title="Sign-in password" description={open ? "Enter your current password, then choose a new one." : "Changing it signs you out on your other devices. You stay signed in here."}>
            {!open && (
              <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                <KeyRound /> Change password
              </Button>
            )}
          </SettingRow>
        )}
        {hasPassword && open && (
          <form
            className="grid gap-4 border-t border-border p-5 sm:max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {/* Hidden username lets password managers save the new password against the right account. */}
            <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="current-password">Current password</Label>
                <button type="button" onClick={() => void emailLink()} disabled={mailing} className="text-[12px] font-medium text-primary hover:underline disabled:opacity-60 cursor-pointer">
                  {mailing ? "Sending…" : "Forgot it? Email me a link"}
                </button>
              </div>
              <Input id="current-password" type={show ? "text" : "password"} autoComplete="current-password" autoFocus value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">New password</Label>
              <div className="relative">
                <Input id="new-password" className="pr-10" type={show ? "text" : "password"} autoComplete="new-password" minLength={10} maxLength={200} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} required />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide passwords" : "Show passwords"} className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <PasswordMeter value={form.next} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input id="confirm-password" type={show ? "text" : "password"} autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} aria-invalid={mismatch} required />
              {mismatch && <p className="text-[12px] text-danger">The passwords don’t match yet.</p>}
            </div>
            {error && <FormError message={error} />}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !ready}>
                {busy && <Loader2 className="animate-spin" />} Update password
              </Button>
              <Button type="button" variant="ghost" onClick={close} disabled={busy}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
