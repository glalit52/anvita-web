"use client";
import { workspaceReturnPath } from "@/lib/return-path";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CircleCheck, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { AuthLayout, FormError, PasswordMeter } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { API_URL, ApiError, get, getSession, hardNavigate, isLive, isVerificationPending, login, loginMfa, logout, signup, verificationFromError, verifyEmailPath } from "@/lib/api";
import { supportLinkPending } from "@/lib/support-link";
import { signedInDestination } from "@/lib/session-hint";
import { useApp } from "@/lib/store";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.1 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
      <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
      <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
      <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
    </svg>
  );
}

function LoginInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [loading, setLoading] = useState<string | null>(null);

  const live = isLive();
  const [form, setForm] = useState({ name: "", email: params.get("email") ?? "", password: "", workspaceName: "" });
  const justReset = params.get("reset") === "1";
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if ((params.get("signout"))) {
      void logout();
      useApp.setState({ liveReady: false });
      return;
    }
    // Already signed in (the proxy normally catches this before the page loads). A support link
    // being checked or confirmed decides where to go itself (see components/support-link.tsx).
    if (getSession() && !supportLinkPending()) hardNavigate(signedInDestination(params.get("next")));
  }, [live, params, router]);

  const [sso, setSso] = useState<{ google: boolean; microsoft: boolean } | null>(null);
  useEffect(() => {

    get<{ google: boolean; microsoft: boolean }>("/auth/sso/providers").then(setSso).catch(() => setSso({ google: false, microsoft: false }));
    const err = params.get("sso_error");
    if (err) setError(err);
  }, [live, params]);

  const go = (which: string) => {
    {
      const provider = which === "ms" ? "microsoft" : "google";
      if (!sso?.[provider]) {
        toast.message(`${provider === "google" ? "Google" : "Microsoft"} sign-in isn't set up on this server — use your email and password.`);
        return;
      }
      setLoading(which);
      const next = workspaceReturnPath(params.get("next"));
      window.location.assign(`${API_URL}/v1/auth/sso/${provider}/start?redirect=${encodeURIComponent(next ?? "/home")}`);
      return;
    }
  };

  // Enterprise SSO: an email whose domain belongs to a SAML workspace signs in through its IdP.
  const [saml, setSaml] = useState<{ loginUrl: string; enforced: boolean } | null>(null);
  const discover = async (email: string) => {
    if ((mode === "signup") || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setSaml(null);
    try {
      const r = await get<{ method: string; loginUrl: string | null; enforced: boolean }>(`/auth/sso/discover?email=${encodeURIComponent(email.trim())}`);
      setSaml(r.method === "saml" && r.loginUrl ? { loginUrl: r.loginUrl, enforced: r.enforced } : null);
    } catch {
      setSaml(null);
    }
  };
  const ssoRedirect = (loginUrl: string) => {
    const next = workspaceReturnPath(params.get("next"));
    window.location.href = `${loginUrl}?redirect=${encodeURIComponent(next ?? "/home")}`;
  };

  // Two-step verification: after the password, ask for the authenticator (or recovery) code.
  const [mfa, setMfa] = useState<{ token: string; code: string } | null>(null);
  const finish = (onboarding: boolean) => {
    useApp.setState({ liveReady: false });
    const next = workspaceReturnPath(params.get("next"));
    hardNavigate(onboarding ? (next ? "/onboarding?next=" + encodeURIComponent(next) : "/onboarding") : next ?? "/home", false);
  };
  const submitMfa = async () => {
    if (!mfa) return;
    setError(null);
    setLoading("otp");
    try {
      await loginMfa(mfa.token, mfa.code.trim());
      finish(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setLoading(null);
    }
  };

  /** Live mode: real email + password auth against the API. */
  const submitLive = async () => {
    if (saml?.enforced && mode !== "signup") return ssoRedirect(saml.loginUrl);
    setError(null);
    setLoading("otp");
    try {
      if (mode === "signup") {
        const r = await signup({ name: form.name.trim(), email: form.email.trim(), password: form.password, workspaceName: form.workspaceName.trim() || `${form.name.trim().split(" ")[0]}'s workspace` });
        if (isVerificationPending(r)) return router.push(verifyEmailPath(r, form.email.trim(), workspaceReturnPath(params.get("next"))));
        if (r.joinedExisting) toast.success("You've joined your company's workspace");
        return finish(!r.joinedExisting);
      }
      const r = await login(form.email.trim(), form.password);
      if ("mfaRequired" in r) {
        setMfa({ token: r.mfaToken, code: "" });
        setLoading(null);
        return;
      }
      finish(false);
    } catch (e) {
      const loginUrl = e instanceof ApiError && e.code === "sso_required" ? (e.details as { loginUrl?: string } | undefined)?.loginUrl : undefined;
      if (loginUrl) return ssoRedirect(loginUrl);
      const pending = verificationFromError(e);
      if (pending) return router.push(verifyEmailPath(pending, form.email.trim(), workspaceReturnPath(params.get("next"))));
      setError(e instanceof Error ? e.message : "Something went wrong");
      setLoading(null);
    }
  };

  const signupMode = mode === "signup";
  return (
    <AuthLayout>
          {!mfa && (
            <div role="tablist" aria-label="Account" className="mb-8 grid grid-cols-2 rounded-xl border border-border bg-muted/60 p-1 text-[13px] font-medium">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  role="tab"
                  type="button"
                  aria-selected={mode === m}
                  onClick={() => { setMode(m); setError(null); }}
                  className={`rounded-lg py-2 transition-colors cursor-pointer ${mode === m ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>
          )}
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight">
            {mfa ? "Two-step verification" : signupMode ? "Hire your AI coworker" : "Welcome back"}
          </h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
            {mfa ? "One more step to keep your workspace safe." : signupMode ? "Create a Medha workspace for your team. It takes under a minute." : "Sign in to your Medha workspace."}
          </p>

          {justReset && !mfa && !signupMode && (
            <p role="status" className="mt-5 flex items-start gap-2 rounded-lg border border-success/20 bg-success-soft px-3 py-2.5 text-[13px] text-success">
              <CircleCheck className="mt-0.5 size-4 shrink-0" /> Password updated. Sign in with your new password.
            </p>
          )}
          {!mfa && (
            <>
              <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
                <Button variant="outline" size="lg" className="h-11 bg-card shadow-sm" onClick={() => go("google")} disabled={!!loading}>
                  {loading === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />} Google
                </Button>
                <Button variant="outline" size="lg" className="h-11 bg-card shadow-sm" onClick={() => go("ms")} disabled={!!loading}>
                  {loading === "ms" ? <Loader2 className="animate-spin" /> : <MicrosoftIcon />} Microsoft
                </Button>
              </div>
              <div className="my-6 flex items-center gap-3 text-[11.5px] font-medium uppercase tracking-wider text-muted-foreground/80">
                <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          {(mfa) ? (
            <form
              className="mt-7 grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitMfa();
              }}
            >
              <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary-soft p-3.5 text-[13px] text-primary-soft-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                Enter the 6-digit code from your authenticator app, or one of your recovery codes.
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="mfa-code">Verification code</Label>
                <Input id="mfa-code" className="h-11 text-center font-mono text-lg tracking-[0.3em]" autoComplete="one-time-code" inputMode="numeric" autoFocus value={mfa.code} onChange={(e) => setMfa({ ...mfa, code: e.target.value })} required />
              </div>
              {error && <FormError message={error} />}
              <Button type="submit" size="lg" className="h-11" disabled={!!loading}>
                {loading === "otp" && <Loader2 className="animate-spin" />} Verify and continue
              </Button>
              <button type="button" className="text-[13px] font-medium text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => { setMfa(null); setError(null); }}>
                ← Use a different account
              </button>
            </form>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitLive();
              }}
            >
              {signupMode && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="name">Your name</Label>
                    <Input id="name" className="h-11" autoComplete="name" placeholder="Priya Sharma" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="workspace">Company</Label>
                    <Input id="workspace" className="h-11" autoComplete="organization" value={form.workspaceName} onChange={(e) => setForm({ ...form, workspaceName: e.target.value })} placeholder="Kesar Foods" />
                  </div>
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="email">Work email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="email" className="h-11 pl-9" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} onBlur={(e) => void discover(e.target.value)} required />
                </div>
              </div>
              {saml && (
                <Button type="button" size="lg" className="h-11" variant={saml.enforced ? "default" : "outline"} onClick={() => ssoRedirect(saml.loginUrl)}>
                  <KeyRound /> Continue with single sign-on
                </Button>
              )}
              {!saml?.enforced && (
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    {!signupMode && (
                      <Link href={form.email ? `/forgot-password?email=${encodeURIComponent(form.email)}` : "/forgot-password"} className="text-[12.5px] font-medium text-primary hover:underline">
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input id="password" className="h-11 pl-9 pr-10" type={showPassword ? "text" : "password"} autoComplete={signupMode ? "new-password" : "current-password"} minLength={signupMode ? 10 : 1} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {signupMode && <PasswordMeter value={form.password} />}
                </div>
              )}
              {error && <FormError message={error} />}
              {!saml?.enforced && (
                <Button type="submit" size="lg" className="mt-1 h-11 text-[14.5px] shadow-sm shadow-primary/20" disabled={!!loading}>
                  {loading === "otp" ? <Loader2 className="animate-spin" /> : null} {signupMode ? "Create workspace" : "Sign in"}
                  {loading !== "otp" && <ArrowRight />}
                </Button>
              )}
            </form>
          )}

          <p className="mt-8 text-center text-[11.5px] leading-relaxed text-muted-foreground">
            By continuing you agree to the{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">Terms of Service</Link> and{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
            <br className="hidden sm:block" /> SAML single sign-on is available on Business plans.
          </p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
