"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, KeyRound, Loader2, RefreshCw, ShieldAlert, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/input";
import { SettingRow } from "@/components/settings-section";
import { get, post, replaceTokens } from "@/lib/api";
import { LoadError, Loading, Skeleton } from "@/components/ui/skeleton";
import { AnyCodeInput, AuthenticatorQr, CodeInput, RecoveryCodesPanel, Steps, codeReady } from "@/components/security/two-step-kit";
import { cn } from "@/lib/utils";

interface Security {
  mfaEnabled: boolean;
  hasPassword: boolean;
  mfaRequired: boolean;
  sessionMethod: string | null;
  ip: string;
  mfaEnrolledAt?: string | null;
  recoveryCodes?: { total: number; remaining: number; generatedAt: string | null } | null;
}
interface Me {
  user: { email: string };
  security: Security;
}
interface Secret {
  secret: string;
  otpauthUrl: string;
  account?: string;
}
type Tokens = { accessToken?: string; refreshToken?: string };

/**
 * What's open in the card:
 * - setup: turning it on (scan → code → save recovery codes)
 * - move: moving to a new phone (current code → scan → code → save recovery codes)
 * - regen: new recovery codes (code → save)
 * - off: turning it off (code)
 */
type Flow =
  | { kind: "setup"; step: 0 | 1 | 2; secret?: Secret; codes?: string[] }
  | { kind: "move"; step: 0 | 1 | 2 | 3; secret?: Secret; codes?: string[] }
  | { kind: "regen"; codes?: string[] }
  | { kind: "off" };

const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null);

/** Two-step verification (authenticator app + recovery codes), for every sign-in method. */
export function TwoStepCard() {
  const params = useSearchParams();
  const [me, setMe] = useState<Me | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    get<Me>("/me").then(
      (m) => (setMe(m), setLoadError(null)),
      (e: Error) => setLoadError(e.message),
    );
  useEffect(() => {
    void refresh();
  }, []);

  const open = (f: Flow | null) => {
    setFlow(f);
    setCode("");
    setRecovery(false);
    setError(null);
  };
  /** Runs an API call with the busy flag; errors show inline and clear the code. */
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setCode("");
    } finally {
      setBusy(false);
    }
  };
  const cancel = () => {
    // A half-finished setup or move leaves a pending secret on the server; drop it.
    if (flow && (flow.kind === "setup" || flow.kind === "move") && flow.secret && !flow.codes) void post("/me/mfa/setup/cancel").catch(() => {});
    open(null);
  };
  const keepTokens = (r: Tokens) => {
    if (r.accessToken && r.refreshToken) replaceTokens(r.accessToken, r.refreshToken);
  };

  if (!me)
    return (
      <>
        <Heading />
        {loadError ? (
          <LoadError compact message={loadError} onRetry={() => { setLoadError(null); void refresh(); }} />
        ) : (
          <Card className="p-5">
            <Loading className="flex items-center justify-between gap-4" label="Loading two-step verification…">
              <div className="flex-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="mt-2 h-3 w-72 max-w-full" />
              </div>
              <Skeleton className="h-8 w-20 rounded-lg" />
            </Loading>
          </Card>
        )}
      </>
    );

  const s = me.security;
  const email = me.user.email;
  const support = s.sessionMethod === "support";
  const required = (s.mfaRequired || params.get("mfa") === "required") && !s.mfaEnabled;
  const rc = s.recoveryCodes;
  const low = !!rc && rc.remaining <= 3;
  // Just turned on: show it as on while the recovery codes are being saved.
  const on = s.mfaEnabled || (flow?.kind === "setup" && flow.step === 2);

  // ─── Turning it on ───
  const startSetup = () =>
    run(async () => {
      const r = await post<Secret>("/me/mfa/setup");
      setFlow({ kind: "setup", step: 0, secret: r });
    });
  const confirmSetup = () =>
    run(async () => {
      const r = await post<{ recoveryCodes: string[] } & Tokens>("/me/mfa/enable", { code });
      keepTokens(r);
      setFlow({ kind: "setup", step: 2, codes: r.recoveryCodes });
      setCode("");
      toast.success("Two-step verification is on");
    });

  // ─── Moving to a new phone ───
  const startMove = () =>
    run(async () => {
      const r = await post<Secret>("/me/mfa/change", { code });
      setFlow({ kind: "move", step: 1, secret: r });
      setCode("");
      setRecovery(false);
    });
  const confirmMove = () =>
    run(async () => {
      const r = await post<{ recoveryCodes: string[]; signedOutSessions?: number } & Tokens>("/me/mfa/change/confirm", { code });
      keepTokens(r);
      setFlow({ kind: "move", step: 3, codes: r.recoveryCodes });
      setCode("");
      toast.success(r.signedOutSessions ? `Authenticator changed. ${r.signedOutSessions} other device${r.signedOutSessions === 1 ? " was" : "s were"} signed out.` : "Authenticator changed");
    });

  // ─── Recovery codes / turning off ───
  const regenerate = () =>
    run(async () => {
      const r = await post<{ recoveryCodes: string[] }>("/me/mfa/recovery-codes", { code });
      setFlow({ kind: "regen", codes: r.recoveryCodes });
      setCode("");
      toast.success("New recovery codes created. The old ones no longer work.");
    });
  const turnOff = () =>
    run(async () => {
      await post("/me/mfa/disable", { code });
      toast("Two-step verification is off");
      open(null);
      await refresh();
    });

  const finish = () => {
    open(null);
    void refresh();
    // Workspace data loads once the session satisfies the policy.
    if (params.get("mfa") === "required" || s.mfaRequired) window.location.href = "/home";
  };

  return (
    <>
      <Heading />
      {required && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-saffron/40 bg-saffron-soft p-3 text-[13px] text-saffron">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" /> Your workspace requires two-step verification. Set it up below to continue.
        </div>
      )}
      <Card className="overflow-hidden">
        {/* Status */}
        <div className="flex flex-wrap items-center gap-4 border-b border-border p-5 last:border-0">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", on ? "bg-success-soft text-success" : "bg-muted text-muted-foreground")}>
            {on ? <ShieldCheck className="size-5" /> : <ShieldOff className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium">
              Authenticator app
              {on ? <Badge variant="success">On</Badge> : <Badge>Off</Badge>}
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
              {on
                ? <>Asked for after your password and after Google or Microsoft sign-in.{fmt(s.mfaEnrolledAt) ? ` On since ${fmt(s.mfaEnrolledAt)}.` : ""}</>
                : "Add a second step to sign-in with a code from Google Authenticator, Microsoft Authenticator, 1Password or Authy. Works with password, Google and Microsoft sign-in."}
            </p>
          </div>
          {!s.mfaEnabled && !flow && !support && (
            <Button onClick={() => void startSetup()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Set up
            </Button>
          )}
        </div>

        {/* Set up: scan → code → save */}
        {flow?.kind === "setup" && (
          <Panel>
            <Steps steps={["Scan QR code", "Enter code", "Save recovery codes"]} current={flow.step} />
            {flow.step === 0 && flow.secret && (
              <>
                <AuthenticatorQr otpauthUrl={flow.secret.otpauthUrl} secret={flow.secret.secret} account={flow.secret.account ?? email} />
                <Actions>
                  <Button onClick={() => setFlow({ ...flow, step: 1 })}>I&apos;ve scanned it</Button>
                  <Button variant="ghost" onClick={cancel}>Cancel</Button>
                </Actions>
              </>
            )}
            {flow.step === 1 && (
              <CodeStep
                title="Enter the 6-digit code your app shows for Medha"
                hint="Codes change every 30 seconds. If one is rejected, wait for the next."
                code={code}
                setCode={setCode}
                busy={busy}
                error={error}
                submitLabel="Verify and turn on"
                onSubmit={() => void confirmSetup()}
                onBack={() => { setFlow({ ...flow, step: 0 }); setError(null); }}
              />
            )}
            {flow.step === 2 && flow.codes && <RecoveryCodesPanel codes={flow.codes} email={email} onDone={finish} />}
          </Panel>
        )}

        {s.mfaEnabled && (
          <>
            {/* Recovery codes */}
            <SettingRow
              title="Recovery codes"
              description={
                rc ? (
                  <span className={cn(low && "text-saffron")}>
                    {rc.remaining} of {rc.total} unused{fmt(rc.generatedAt) ? ` · created ${fmt(rc.generatedAt)}` : ""}
                    {rc.remaining === 0 ? ". Create new ones now so you can't get locked out." : low ? ". Running low: create a new set." : ". Each signs you in once if you can't use your phone."}
                  </span>
                ) : (
                  "Each signs you in once if you can't use your phone."
                )
              }
            >
              {!support && flow?.kind !== "regen" && (
                <Button variant={low ? "default" : "outline"} size="sm" onClick={() => open({ kind: "regen" })}>
                  <RefreshCw /> New codes
                </Button>
              )}
            </SettingRow>
            {flow?.kind === "regen" && (
              <Panel>
                {!flow.codes ? (
                  <CodeStep
                    title="Confirm with your authenticator app"
                    hint="Your current recovery codes stop working once the new set is created."
                    code={code}
                    setCode={setCode}
                    busy={busy}
                    error={error}
                    submitLabel="Create new codes"
                    onSubmit={() => void regenerate()}
                    onBack={cancel}
                    backLabel="Cancel"
                  />
                ) : (
                  <RecoveryCodesPanel codes={flow.codes} email={email} onDone={finish} />
                )}
              </Panel>
            )}

            {/* Move to a new phone */}
            <SettingRow title="Phone or app" description="Got a new phone or want to use a different app? Move two-step verification to it. Other devices are signed out.">
              {!support && flow?.kind !== "move" && (
                <Button variant="outline" size="sm" onClick={() => open({ kind: "move", step: 0 })}>
                  <Smartphone /> Move to a new phone
                </Button>
              )}
            </SettingRow>
            {flow?.kind === "move" && (
              <Panel>
                <Steps steps={["Confirm it's you", "Scan new QR", "Enter new code", "Save codes"]} current={flow.step} />
                {flow.step === 0 && (
                  <CodeStep
                    title={recovery ? "Enter one of your recovery codes" : "Enter a code from your current authenticator app"}
                    hint={recovery ? "Use this if you've lost your old phone. The code is used up." : "Lost your old phone? Use a recovery code instead."}
                    code={code}
                    setCode={setCode}
                    recovery={recovery}
                    onToggleRecovery={() => { setRecovery(!recovery); setCode(""); setError(null); }}
                    busy={busy}
                    error={error}
                    submitLabel="Continue"
                    onSubmit={() => void startMove()}
                    onBack={cancel}
                    backLabel="Cancel"
                  />
                )}
                {flow.step === 1 && flow.secret && (
                  <>
                    <AuthenticatorQr otpauthUrl={flow.secret.otpauthUrl} secret={flow.secret.secret} account={flow.secret.account ?? email} />
                    <p className="text-[12.5px] text-muted-foreground">Scan this with your <span className="font-medium text-foreground">new</span> phone or app. Your old app keeps working until you finish.</p>
                    <Actions>
                      <Button onClick={() => setFlow({ ...flow, step: 2 })}>I&apos;ve scanned it</Button>
                      <Button variant="ghost" onClick={cancel}>Cancel</Button>
                    </Actions>
                  </>
                )}
                {flow.step === 2 && (
                  <CodeStep
                    title="Enter the 6-digit code from your NEW app"
                    hint="This replaces your old authenticator and recovery codes, and signs out your other devices."
                    code={code}
                    setCode={setCode}
                    busy={busy}
                    error={error}
                    submitLabel="Switch authenticator"
                    onSubmit={() => void confirmMove()}
                    onBack={() => { setFlow({ ...flow, step: 1 }); setError(null); }}
                  />
                )}
                {flow.step === 3 && flow.codes && <RecoveryCodesPanel codes={flow.codes} email={email} onDone={finish} />}
              </Panel>
            )}

            {/* Turn off */}
            <SettingRow title="Turn off two-step verification" description="Your account will only be protected by your password or Google / Microsoft sign-in.">
              {!support && flow?.kind !== "off" && (
                <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => open({ kind: "off" })}>
                  <ShieldOff /> Turn off
                </Button>
              )}
            </SettingRow>
            {flow?.kind === "off" && (
              <Panel tone="danger">
                <CodeStep
                  title={recovery ? "Enter a recovery code to turn it off" : "Enter a code from your authenticator app to turn it off"}
                  hint="We'll email you to confirm the change."
                  code={code}
                  setCode={setCode}
                  recovery={recovery}
                  onToggleRecovery={() => { setRecovery(!recovery); setCode(""); setError(null); }}
                  busy={busy}
                  error={error}
                  submitLabel="Turn off"
                  danger
                  onSubmit={() => void turnOff()}
                  onBack={cancel}
                  backLabel="Keep it on"
                />
              </Panel>
            )}
          </>
        )}
        {support && <p className="px-5 py-3 text-[12.5px] text-muted-foreground">Support sessions are read-only and can&apos;t change two-step verification.</p>}
      </Card>
    </>
  );
}

function Heading() {
  return <h3 className="mb-3 mt-8 text-[15px] font-semibold">Two-step verification</h3>;
}

function Panel({ children, tone }: { children: React.ReactNode; tone?: "danger" }) {
  return <div className={cn("grid gap-5 border-b border-border p-5 last:border-0", tone === "danger" ? "bg-danger-soft/40" : "bg-subtle/60")}>{children}</div>;
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function CodeStep(p: {
  title: string;
  hint?: string;
  code: string;
  setCode: (v: string) => void;
  busy: boolean;
  error: string | null;
  submitLabel: string;
  onSubmit: () => void;
  onBack: () => void;
  backLabel?: string;
  recovery?: boolean;
  onToggleRecovery?: () => void;
  danger?: boolean;
}) {
  const recovery = !!p.recovery;
  const ready = codeReady(p.code, recovery);
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !p.busy) p.onSubmit();
      }}
    >
      <div>
        <Label htmlFor="two-step-code" className="text-[13.5px] font-medium text-foreground">{p.title}</Label>
        {p.hint && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{p.hint}</p>}
      </div>
      {p.onToggleRecovery ? (
        <AnyCodeInput id="two-step-code" autoFocus recovery={recovery} value={p.code} onChange={p.setCode} />
      ) : (
        <CodeInput id="two-step-code" autoFocus value={p.code} onChange={p.setCode} />
      )}
      {p.error && (
        <p role="alert" className="max-w-md rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[13px] text-danger">
          {p.error}
        </p>
      )}
      <Actions>
        <Button type="submit" variant={p.danger ? "danger" : "default"} disabled={!ready || p.busy}>
          {p.busy && <Loader2 className="animate-spin" />} {p.submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={p.onBack}>
          {!p.backLabel && <ArrowLeft />} {p.backLabel ?? "Back"}
        </Button>
        {p.onToggleRecovery && (
          <button type="button" className="ml-auto cursor-pointer text-[13px] font-medium text-primary hover:underline" onClick={p.onToggleRecovery}>
            {recovery ? "Use my authenticator app" : "Use a recovery code"}
          </button>
        )}
      </Actions>
    </form>
  );
}
