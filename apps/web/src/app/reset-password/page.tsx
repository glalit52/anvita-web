"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CircleCheck, Eye, EyeOff, KeyRound, Link2Off, Loader2, Lock } from "lucide-react";
import { AuthIcon, AuthLayout, FormError, PasswordMeter } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { checkResetToken, resetPassword } from "@/lib/api";

/** Kept for the tab's lifetime so a refresh doesn't lose the link (the fragment is cleared from the address bar). */
const STORE = "medha-reset-token";

type State =
  | { step: "checking" }
  | { step: "invalid"; message: string }
  | { step: "form"; token: string; email: string; mfaEnabled: boolean }
  | { step: "done"; mfaEnabled: boolean };

export default function ResetPasswordPage() {
  const [state, setState] = useState<State>({ step: "checking" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The link is /reset-password#token=…: the fragment never reaches any server or log.
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("token");
    const fromQuery = new URLSearchParams(window.location.search).get("token");
    const token = fromHash || fromQuery || sessionStorage.getItem(STORE);
    if (fromHash || fromQuery) {
      sessionStorage.setItem(STORE, (fromHash || fromQuery)!);
      window.history.replaceState(null, "", "/reset-password");
    }
    if (!token) return setState({ step: "invalid", message: "This page needs the link from your reset email." });
    checkResetToken(token).then(
      (r) => setState({ step: "form", token, email: r.email, mfaEnabled: r.mfaEnabled }),
      (e: unknown) => {
        sessionStorage.removeItem(STORE);
        setState({ step: "invalid", message: e instanceof Error ? e.message : "This reset link can’t be used." });
      },
    );
  }, []);

  const mismatch = confirm.length > 0 && confirm !== password;

  const submit = async () => {
    if (state.step !== "form") return;
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (password !== confirm) return setError("The two passwords don’t match.");
    setBusy(true);
    setError(null);
    try {
      await resetPassword(state.token, password);
      sessionStorage.removeItem(STORE);
      setState({ step: "done", mfaEnabled: state.mfaEnabled });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn’t update your password";
      if (/invalid|expired|already used/i.test(message)) {
        sessionStorage.removeItem(STORE);
        setState({ step: "invalid", message });
      } else setError(message);
    } finally {
      setBusy(false);
    }
  };

  const back = { href: "/login", label: "Back to sign in" };

  if (state.step === "checking") {
    return (
      <AuthLayout back={back}>
        <div className="flex items-center gap-3 text-[14px] text-muted-foreground" role="status">
          <Loader2 className="size-5 animate-spin" /> Checking your reset link…
        </div>
      </AuthLayout>
    );
  }

  if (state.step === "invalid") {
    return (
      <AuthLayout back={back}>
        <AuthIcon tone="danger"><Link2Off /></AuthIcon>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">This link can’t be used</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{state.message}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">Reset links work once and expire after 30 minutes. Requesting a new one only takes a moment.</p>
        <div className="mt-8 grid gap-2.5">
          <Button asChild size="lg" className="h-11">
            <Link href="/forgot-password">Request a new link <ArrowRight /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-11">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (state.step === "done") {
    return (
      <AuthLayout back={back}>
        <AuthIcon tone="success"><CircleCheck /></AuthIcon>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Password updated</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
          For your security we’ve signed you out on every device. Sign in with your new password{state.mfaEnabled ? "; you’ll still be asked for your 2-step verification code" : ""}.
        </p>
        <Button asChild size="lg" className="mt-8 h-11 w-full">
          <Link href="/login?reset=1">Sign in <ArrowRight /></Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout back={back}>
      <AuthIcon><KeyRound /></AuthIcon>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
        For <span className="font-medium text-foreground">{state.email}</span>. Use at least 10 characters; a short phrase is easier to remember.
      </p>
      <form
        className="mt-8 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="new-password">New password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="new-password" className="h-11 pl-9 pr-10" type={show ? "text" : "password"} autoComplete="new-password" autoFocus minLength={10} maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <PasswordMeter value={password} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="confirm-password" className="h-11 pl-9" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch} required />
          </div>
          {mismatch && <p className="text-[12px] text-danger">The passwords don’t match yet.</p>}
        </div>
        {error && <FormError message={error} />}
        <Button type="submit" size="lg" className="mt-1 h-11 text-[14.5px] shadow-sm shadow-primary/20" disabled={busy || password.length < 10 || password !== confirm}>
          {busy ? <Loader2 className="animate-spin" /> : null} Update password
        </Button>
        <p className="text-center text-[12px] text-muted-foreground">Updating signs you out on every device.</p>
      </form>
    </AuthLayout>
  );
}
