"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CircleCheck, Link2Off, Loader2, Mail, MailWarning, RotateCw } from "lucide-react";
import { AuthIcon, AuthLayout, FormError } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { brand } from "@/lib/site";
import { hardNavigate, VERIFY_EMAIL_KEY, resendVerification, verifyEmail } from "@/lib/api";
import { signedInDestination } from "@/lib/session-hint";
import { useApp } from "@/lib/store";

/** Kept for the tab's lifetime so a refresh doesn't lose the link (the fragment is cleared from the address bar). */
const TOKEN_KEY = "medha-verify-token";
const COOLDOWN = 60;

type State =
  | { step: "pending" }
  | { step: "verifying" }
  | { step: "invalid"; message: string }
  | { step: "verified"; loginUrl?: string };

function VerifyEmailInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [state, setState] = useState<State>({ step: "pending" });
  const masked = params.get("email");
  const delivery = params.get("delivery");
  const started = useRef(false);

  // Opened from the email: /verify-email#token=… (the fragment never reaches a server or log).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("token");
    const token = fromHash || sessionStorage.getItem(TOKEN_KEY);
    if (!token) return;
    if (fromHash) {
      sessionStorage.setItem(TOKEN_KEY, fromHash);
      window.history.replaceState(null, "", "/verify-email");
    }
    setState({ step: "verifying" });
    verifyEmail(token).then(
      (r) => {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(VERIFY_EMAIL_KEY);
        if (!r.signedIn) return setState({ step: "verified", loginUrl: r.loginUrl });
        useApp.setState({ liveReady: false });
        setState({ step: "verified" });
        const next = params.get("next");
        const to = r.redirect === "/onboarding" ? (next ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding") : signedInDestination(next ?? r.redirect);
        setTimeout(() => hardNavigate(to), 900);
      },
      (e: unknown) => {
        sessionStorage.removeItem(TOKEN_KEY);
        setState({ step: "invalid", message: e instanceof Error ? e.message : "This link can’t be used." });
      },
    );
  }, [params, router]);

  const back = { href: "/login", label: "Back to sign in" };

  if (state.step === "verifying") {
    return (
      <AuthLayout back={back}>
        <div className="flex items-center gap-3 text-[14px] text-muted-foreground" role="status" aria-live="polite">
          <Loader2 className="size-5 animate-spin" /> Confirming your email…
        </div>
      </AuthLayout>
    );
  }

  if (state.step === "verified") {
    return (
      <AuthLayout back={back}>
        <AuthIcon tone="success"><CircleCheck /></AuthIcon>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Email confirmed</h1>
        {state.loginUrl ? (
          <>
            <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">Your organisation signs in with single sign-on. Continue there to open {brand.name}.</p>
            <Button asChild size="lg" className="mt-8 h-11 w-full">
              <a href={state.loginUrl}>Continue with single sign-on <ArrowRight /></a>
            </Button>
          </>
        ) : (
          <p className="mt-2 flex items-center gap-2 text-[14.5px] leading-relaxed text-muted-foreground" role="status" aria-live="polite">
            <Loader2 className="size-4 animate-spin" /> Signing you in…
          </p>
        )}
      </AuthLayout>
    );
  }

  if (state.step === "invalid") {
    return (
      <AuthLayout back={back}>
        <AuthIcon tone="danger"><Link2Off /></AuthIcon>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">This link can’t be used</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{state.message}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">Confirmation links work once and expire after 48 hours. If you already confirmed, just sign in.</p>
        <Resend className="mt-8" />
        <Button asChild size="lg" variant="outline" className="mt-2.5 h-11 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout back={back}>
      <AuthIcon>{delivery === "unavailable" ? <MailWarning /> : <Mail />}</AuthIcon>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Check your inbox</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
        We’ve sent a confirmation link to {masked ? <span className="font-medium text-foreground">{masked}</span> : "your email address"}. Open it on any device to finish setting up your account. It expires in 48 hours.
      </p>
      {delivery === "unavailable" && (
        <div className="mt-5 rounded-xl border border-warning/30 bg-warning/10 p-3.5 text-[13px] leading-relaxed text-foreground" role="alert">
          Email delivery isn’t set up on this server yet, so the link couldn’t be sent. Contact <a className="font-medium text-primary hover:underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a> and we’ll activate your account.
        </div>
      )}
      <ul className="mt-6 grid gap-2 text-[13px] text-muted-foreground">
        <li>• Can’t find it? Check spam or promotions, and search for “{brand.name}”.</li>
        <li>• You can’t sign in until the address is confirmed, including with Google or Microsoft.</li>
      </ul>
      <Resend className="mt-8" />
      <p className="mt-6 text-center text-[13px] text-muted-foreground">
        Wrong address? <Link href="/login?mode=signup" className="font-medium text-primary hover:underline">Sign up again</Link>
      </p>
    </AuthLayout>
  );
}

/** "Send it again", with a cooldown. Asks for the address when this tab doesn't know it (e.g. after Google sign-in). */
function Resend({ className }: { className?: string }) {
  const [email, setEmail] = useState("");
  const [known, setKnown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const e = sessionStorage.getItem(VERIFY_EMAIL_KEY);
    if (e) {
      setEmail(e);
      setKnown(true);
    }
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Enter the email address you signed up with.");
    setBusy(true);
    setError(null);
    try {
      const r = await resendVerification(email.trim());
      setNote(r.delivery === "unavailable" ? "Email delivery isn’t set up on this server yet." : "If that address has an account waiting to be confirmed, a new link is on its way.");
      setWait(COOLDOWN);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t send the link");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      {!known && (
        <div className="mb-3 grid gap-1.5">
          <Label htmlFor="resend-email">Email address</Label>
          <Input id="resend-email" className="h-11" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      )}
      <Button type="submit" size="lg" variant={known ? "outline" : "default"} className="h-11 w-full" disabled={busy || wait > 0}>
        {busy ? <Loader2 className="animate-spin" /> : <RotateCw />} {wait > 0 ? `Send again in ${wait}s` : "Send the link again"}
      </Button>
      {note && <p className="mt-2 text-center text-[12.5px] text-muted-foreground" role="status">{note}</p>}
      {error && <div className="mt-3"><FormError message={error} /></div>}
    </form>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailInner />
    </Suspense>
  );
}
