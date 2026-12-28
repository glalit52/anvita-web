"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/auth/auth-ui";
import { MfaChallengeForm, recoveryNotice } from "@/components/security/two-step-kit";
import { hardNavigate, loginMfa, setSession } from "@/lib/api";
import { useApp } from "@/lib/store";

const safePath = (p: string | null | undefined) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/home");

/**
 * Landing page after Google / Microsoft sign-in. The API passes tokens in the URL fragment (never
 * sent to servers). With two-step verification on, it passes a short-lived challenge instead and
 * this page asks for the authenticator code.
 */
export default function AuthCallbackPage() {
  const [error, setError] = useState<string | null>(null);
  const [mfa, setMfa] = useState<{ token: string; email: string } | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1));
    // Take the secrets out of the address bar (and history) straight away.
    window.history.replaceState(null, "", "/auth/callback");
    const mfaToken = p.get("mfa_token");
    if (mfaToken) return setMfa({ token: mfaToken, email: p.get("email") ?? "" });
    const access = p.get("access_token");
    const refresh = p.get("refresh_token");
    if (!access || !refresh) return setError("Sign-in didn't complete. Please try again.");
    setSession({ accessToken: access, refreshToken: refresh, workspaceId: p.get("workspace_id") || null });
    useApp.setState({ liveReady: false });
    hardNavigate(safePath(p.get("redirect")));
  }, []);

  if (mfa)
    return (
      <AuthLayout back={{ href: "/login", label: "Back to sign in" }}>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Two-step verification</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">You signed in with Google or Microsoft. One more step to keep your workspace safe.</p>
        <MfaChallengeForm
          email={mfa.email}
          cancelLabel="← Sign in another way"
          onCancel={() => hardNavigate("/login", false)}
          onSubmit={async (code) => {
            const r = await loginMfa(mfa.token, code);
            recoveryNotice(r);
            useApp.setState({ liveReady: false });
            hardNavigate(safePath(r.redirect));
          }}
        />
      </AuthLayout>
    );

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-[14px] text-muted-foreground">
      {error ? (
        <>
          <p>{error}</p>
          <Link href="/login" className="font-medium text-primary hover:underline">
            Back to sign in
          </Link>
        </>
      ) : (
        <>
          <Loader2 className="size-5 animate-spin" /> Signing you in…
        </>
      )}
    </div>
  );
}
