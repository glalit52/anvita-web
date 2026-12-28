"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, Mail, MailCheck, MailWarning } from "lucide-react";
import { AuthIcon, AuthLayout, FormError } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ApiError, requestPasswordReset, type ForgotPasswordResult } from "@/lib/api";

const RESEND_AFTER = 60;

function ForgotPasswordInner() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<(ForgotPasswordResult & { to: string }) | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async (to: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await requestPasswordReset(to.trim());
      setSent({ ...r, to: to.trim() });
      setWait(RESEND_AFTER);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? "Too many attempts. Wait a minute and try again." : e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const loginHref = `/login${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`;

  if (sent?.delivery === "unavailable") {
    return (
      <AuthLayout back={{ href: loginHref, label: "Back to sign in" }}>
        <AuthIcon tone="danger"><MailWarning /></AuthIcon>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Email isn’t set up yet</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
          This Medha server can’t send email right now, so a reset link can’t be delivered. Ask your workspace admin to reset your access, or contact <a className="font-medium text-primary hover:underline" href="mailto:support@anvita.ai">support@anvita.ai</a>.
        </p>
        <Button asChild size="lg" variant="outline" className="mt-8 h-11">
          <Link href={loginHref}>Back to sign in</Link>
        </Button>
      </AuthLayout>
    );
  }

  if (sent) {
    return (
      <AuthLayout back={{ href: loginHref, label: "Back to sign in" }}>
        <AuthIcon><MailCheck /></AuthIcon>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Check your inbox</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
          If an account exists for <span className="font-medium text-foreground">{sent.to}</span>, we’ve sent a link to choose a new password. It works once and expires in {sent.expiresInMinutes} minutes.
        </p>
        <ul className="mt-6 grid gap-2 rounded-xl border border-border bg-subtle p-4 text-[13px] text-muted-foreground">
          <li>• Not there after a minute? Check your spam or promotions folder.</li>
          <li>• The email comes from Medha and the subject is “Reset your Medha password”.</li>
        </ul>
        {error && <div className="mt-4"><FormError message={error} /></div>}
        <div className="mt-8 grid gap-2.5">
          <Button asChild size="lg" className="h-11">
            <Link href={loginHref}>Back to sign in <ArrowRight /></Link>
          </Button>
          <Button size="lg" variant="outline" className="h-11" disabled={busy || wait > 0} onClick={() => void send(sent.to)}>
            {busy && <Loader2 className="animate-spin" />} {wait > 0 ? `Resend email in ${wait}s` : "Resend email"}
          </Button>
          <button type="button" onClick={() => { setSent(null); setError(null); }} className="mt-1 text-[13px] font-medium text-muted-foreground hover:text-foreground cursor-pointer">
            Use a different email
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout back={{ href: loginHref, label: "Back to sign in" }}>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Forgot your password?</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">Enter the email you use for Medha and we’ll send you a link to choose a new one.</p>
      <form
        className="mt-8 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void send(email);
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="email">Work email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="email" className="h-11 pl-9" type="email" autoComplete="email" autoFocus placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        </div>
        {error && <FormError message={error} />}
        <Button type="submit" size="lg" className="mt-1 h-11 text-[14.5px] shadow-sm shadow-primary/20" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null} Send reset link {!busy && <ArrowRight />}
        </Button>
      </form>
      <p className="mt-8 text-center text-[13px] text-muted-foreground">
        Remembered it? <Link href={loginHref} className="font-medium text-primary hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordInner />
    </Suspense>
  );
}
