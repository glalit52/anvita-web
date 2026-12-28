"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { hardNavigate, acceptInvite, get, isLive, isVerificationPending, loginMfa, verifyEmailPath } from "@/lib/api";
import { MfaChallengeForm, recoveryNotice } from "@/components/security/two-step-kit";
import { useApp } from "@/lib/store";

interface Invite { email: string; name: string; role: string; workspace: string; hasAccount: boolean }

/** Accept a workspace invite: create an account (or confirm an existing one) and join. */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);

  useEffect(() => {

    get<Invite>(`/auth/invites/${token}`)
      .then((i) => {
        setInvite(i);
        setName(i.name);
      })
      .catch((e: Error) => setError(e.message));
  }, [token]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await acceptInvite(token, password, invite?.hasAccount ? undefined : name.trim());
      // A new account confirms its email first; the invite is activated when the link is clicked.
      if (isVerificationPending(r)) return router.push(verifyEmailPath(r, invite?.email));
      // Existing account with two-step verification: ask for the code before signing in.
      if ("mfaRequired" in r) {
        setMfaToken(r.mfaToken);
        setBusy(false);
        return;
      }
      useApp.setState({ liveReady: false });
      hardNavigate("/home", false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't accept the invite");
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-background px-5 py-6 sm:px-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(55%_100%_at_50%_0%,rgba(0,102,255,0.10),transparent)]" />
      <Link href="/" className="relative w-fit">
        <Logo />
      </Link>
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
        <div className="rounded-[22px] border border-border bg-card p-6 shadow-soft sm:p-8">
        {!invite && !error && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}
        {invite && mfaToken && (
          <>
            <h1 className="text-[24px] font-semibold tracking-tight">Two-step verification</h1>
            <p className="mt-1.5 text-[14px] text-muted-foreground">You&apos;ve joined {invite.workspace}. Enter your code to sign in.</p>
            <MfaChallengeForm
              email={invite.email}
              onSubmit={async (code) => {
                const r = await loginMfa(mfaToken, code);
                recoveryNotice(r);
                useApp.setState({ liveReady: false });
                hardNavigate("/home", false);
              }}
            />
          </>
        )}
        {invite && !mfaToken && (
          <>
            <span className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3d9bff] to-[#0b3fb8] text-lg font-bold text-white shadow-sm">{invite.workspace.slice(0, 1).toUpperCase()}</span>
            <h1 className="text-[24px] font-semibold tracking-tight">Join {invite.workspace}</h1>
            <p className="mt-1.5 text-[14px] text-muted-foreground">
              You’ve been invited as <span className="font-medium text-foreground">{invite.role}</span> ({invite.email}).
            </p>
            <form
              className="mt-6 grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {!invite.hasAccount && (
                <div className="grid gap-1.5">
                  <Label htmlFor="name">Your name</Label>
                  <Input id="name" className="h-11" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="password">{invite.hasAccount ? "Your Medha password" : "Choose a password"}</Label>
                <Input id="password" className="h-11" type="password" minLength={10} autoComplete={invite.hasAccount ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              {error && <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[13px] text-danger">{error}</p>}
              <Button type="submit" size="lg" className="mt-1 h-11" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />} Join workspace
              </Button>
            </form>
          </>
        )}
        {!invite && error && (
          <div className="text-center">
            <p className="text-[15px] font-medium">This invite can’t be used</p>
            <p className="mt-1 text-[13px] text-muted-foreground">{error}</p>
            <Button asChild className="mt-5" variant="outline">
              <Link href="/login">Go to sign in</Link>
            </Button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
