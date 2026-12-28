"use client";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Download, KeyRound, Loader2, Printer, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { BrandedQr } from "@/components/security/branded-qr";
import { downloadFile } from "@/lib/download";
import { cn } from "@/lib/utils";

/** Apps that read the QR code. */
export const AUTHENTICATOR_APPS = "Google Authenticator, Microsoft Authenticator, 1Password or Authy";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it yourself.");
  }
}

/** Branded QR for an otpauth:// URL, plus the key to type in by hand. */
export function AuthenticatorQr({ otpauthUrl, secret, account }: { otpauthUrl: string; secret: string; account?: string }) {
  const grouped = secret.replace(/(.{4})/g, "$1 ").trim();
  return (
    <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="mx-auto rounded-[22px] border border-border bg-white p-2.5 shadow-soft">
        <BrandedQr value={otpauthUrl} size={196} label="QR code for your authenticator app" />
      </div>
      <div className="min-w-0 text-[13px]">
        <p className="flex items-center gap-1.5 font-medium text-foreground">
          <Smartphone className="size-4 text-primary" /> Scan with your authenticator app
        </p>
        <p className="mt-1 leading-relaxed text-muted-foreground">
          Open {AUTHENTICATOR_APPS}, tap <span className="font-medium text-foreground">+</span> and scan the code. It will show up as <span className="font-medium text-foreground">Medha{account ? ` (${account})` : ""}</span>.
        </p>
        <p className="mt-3 text-[12px] text-muted-foreground">Can&apos;t scan? Choose &ldquo;Enter a setup key&rdquo; and type this key (time-based):</p>
        <div className="mt-1.5 flex items-center gap-2">
          <code data-testid="totp-secret" className="min-w-0 flex-1 break-all rounded-lg border border-border bg-subtle px-3 py-2 font-mono text-[12.5px] tracking-wide text-foreground">
            {grouped}
          </code>
          <Button type="button" size="icon-sm" variant="outline" aria-label="Copy setup key" onClick={() => void copy(secret, "Setup key")}>
            <Copy />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** 6-digit code input: numeric keyboard, paste-friendly, one-time-code autofill. */
export function CodeInput({ value, onChange, id, autoFocus, label = "6-digit code" }: { value: string; onChange: (v: string) => void; id?: string; autoFocus?: boolean; label?: string }) {
  return (
    <Input
      id={id}
      aria-label={id ? undefined : label}
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus={autoFocus}
      maxLength={6}
      placeholder="000000"
      className="h-12 w-full max-w-[220px] text-center font-mono text-xl tracking-[0.45em] placeholder:text-muted-foreground/40"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
    />
  );
}

/** Code from the app, or a recovery code (letters and a dash). */
export function AnyCodeInput({ value, onChange, id, autoFocus, recovery }: { value: string; onChange: (v: string) => void; id?: string; autoFocus?: boolean; recovery: boolean }) {
  if (!recovery) return <CodeInput id={id} value={value} onChange={onChange} autoFocus={autoFocus} />;
  return (
    <Input
      id={id}
      autoComplete="off"
      autoCapitalize="none"
      spellCheck={false}
      autoFocus={autoFocus}
      maxLength={14}
      placeholder="xxxxx-xxxxx"
      className="h-12 w-full max-w-[240px] text-center font-mono text-lg tracking-[0.18em] placeholder:text-muted-foreground/40"
      value={value}
      onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-\s]/g, "").slice(0, 14))}
    />
  );
}

export const codeReady = (code: string, recovery: boolean) => (recovery ? code.replace(/[\s-]/g, "").length === 10 : /^\d{6}$/.test(code));

function codesText(codes: string[], email: string) {
  const when = new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  return [
    "Medha — two-step verification recovery codes",
    `Account: ${email}`,
    `Created: ${when}`,
    "",
    "Use one of these if you can't use your authenticator app: on the sign-in",
    'screen choose "Use a recovery code". Each code works once.',
    "",
    ...codes.map((c, i) => `${String(i + 1).padStart(2, " ")}. ${c}`),
    "",
    "Keep them private and somewhere safe (a password manager is best).",
    "Creating new codes in Settings → Profile makes these stop working.",
    "",
  ].join("\n");
}

function printCodes(codes: string[], email: string) {
  const w = window.open("", "_blank", "width=640,height=760");
  if (!w) {
    toast.error("Your browser blocked the print window. Download the codes instead.");
    return;
  }
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  w.document.write(
    `<!doctype html><title>Medha recovery codes</title><style>body{font-family:Inter,system-ui,sans-serif;padding:40px;color:#0b0f19}header{display:flex;align-items:center;gap:10px;margin-bottom:18px}img{width:32px;height:32px}h1{font-size:19px;margin:0}p{color:#475467;font-size:13px;margin:4px 0}ol{columns:2;font:16px/2.1 ui-monospace,Menlo,monospace;padding:16px 16px 16px 40px;border:1px solid #e5e8f0;border-radius:12px;margin:18px 0}</style><header><img src="${location.origin}/medha.svg" alt=""><h1>Medha recovery codes</h1></header><p>${esc(email)} · ${esc(new Date().toLocaleString())}</p><p>Each code signs you in once if you can't use your authenticator app. Keep this page private.</p><ol>${codes.map((c) => `<li>${esc(c)}</li>`).join("")}</ol><p>Creating new codes in Settings → Profile makes these stop working.</p><script>window.onload=()=>{setTimeout(()=>window.print(),150)}</script>`,
  );
  w.document.close();
}

/**
 * Shows freshly issued recovery codes once, with download / copy / print, and asks the person to
 * confirm they saved them before continuing.
 */
export function RecoveryCodesPanel({ codes, email, onDone, doneLabel = "Done" }: { codes: string[]; email: string; onDone: () => void; doneLabel?: string }) {
  const [saved, setSaved] = useState(false);
  const [acted, setActed] = useState(false);
  const checkId = useId();
  const file = `medha-recovery-codes-${email.split("@")[0] || "account"}.txt`;
  return (
    <div className="grid gap-4" data-testid="recovery-codes">
      <div className="rounded-xl border border-saffron/40 bg-saffron-soft p-3.5 text-[12.5px]">
        <p className="font-medium text-foreground">Save these recovery codes now</p>
        <p className="mt-0.5 leading-relaxed text-muted-foreground">If you lose your phone, each code signs you in once. You won&apos;t see them again, so download or print them and keep them somewhere private.</p>
      </div>
      <ol className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-border bg-subtle p-4 font-mono text-[13.5px] sm:gap-x-8">
        {codes.map((c, i) => (
          <li key={c} className="flex items-baseline gap-2" data-testid="recovery-code">
            <span className="w-5 text-right text-[11px] text-muted-foreground">{i + 1}.</span>
            <span className="tracking-wide text-foreground">{c}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { downloadFile(file, codesText(codes, email)); setActed(true); }}>
          <Download /> Download .txt
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => { void copy(codes.join("\n"), "Recovery codes"); setActed(true); }}>
          <Copy /> Copy
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => { printCodes(codes, email); setActed(true); }}>
          <Printer /> Print
        </Button>
      </div>
      <label htmlFor={checkId} className="flex cursor-pointer items-start gap-2.5 text-[13px]">
        <input id={checkId} type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        <span>
          I&apos;ve saved my recovery codes somewhere safe
          {!acted && <span className="text-muted-foreground"> (download, copy or print them first)</span>}
        </span>
      </label>
      <div>
        <Button type="button" disabled={!saved} onClick={onDone}>
          <ShieldCheck /> {doneLabel}
        </Button>
      </div>
    </div>
  );
}

/** Numbered step header for the setup flows. */
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-[12px]" aria-label="Setup steps">
      {steps.map((s, i) => (
        <li key={s} className="flex min-w-0 items-center gap-2" aria-current={i === current ? "step" : undefined}>
          <span
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold transition-colors",
              i < current ? "bg-success text-white" : i === current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            {i < current ? <Check className="size-3" /> : i + 1}
          </span>
          <span className={cn("hidden truncate sm:inline", i === current ? "font-medium text-foreground" : "text-muted-foreground")}>{s}</span>
          {i < steps.length - 1 && <span className="h-px w-4 shrink-0 bg-border sm:w-8" />}
        </li>
      ))}
    </ol>
  );
}

/**
 * The second sign-in step: a code from the authenticator app, or a recovery code. Used after a
 * password, after Google / Microsoft sign-in, and when joining a workspace.
 */
export function MfaChallengeForm({ onSubmit, onCancel, cancelLabel = "← Use a different account", email }: { onSubmit: (code: string) => Promise<void>; onCancel?: () => void; cancelLabel?: string; email?: string }) {
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (!codeReady(code, recovery)) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(code.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setCode("");
      setBusy(false);
    }
  };
  return (
    <form
      className="mt-7 grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary-soft p-3.5 text-[13px] text-primary-soft-foreground">
        {recovery ? <KeyRound className="mt-0.5 size-4 shrink-0" /> : <Smartphone className="mt-0.5 size-4 shrink-0" />}
        <span>
          {recovery
            ? "Enter one of the recovery codes you saved when you set up two-step verification. Each code works once."
            : <>Open your authenticator app and enter the 6-digit code for <span className="font-medium">Medha{email ? ` (${email})` : ""}</span>.</>}
        </span>
      </div>
      <div className="grid justify-items-center gap-2">
        <Label htmlFor="mfa-code" className="sr-only">{recovery ? "Recovery code" : "Authenticator code"}</Label>
        <AnyCodeInput
          id="mfa-code"
          autoFocus
          recovery={recovery}
          value={code}
          onChange={(v) => {
            setCode(v);
            // Six digits typed or pasted: sign in without another click.
            if (!recovery && /^\d{6}$/.test(v) && !busy) setTimeout(() => (document.getElementById("mfa-submit") as HTMLButtonElement | null)?.click(), 0);
          }}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[13px] text-danger">
          {error}
        </p>
      )}
      <Button id="mfa-submit" type="submit" size="lg" className="h-11" disabled={busy || !codeReady(code, recovery)}>
        {busy && <Loader2 className="animate-spin" />} Verify and continue
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <button
          type="button"
          className="cursor-pointer font-medium text-primary hover:underline"
          onClick={() => {
            setRecovery(!recovery);
            setCode("");
            setError(null);
          }}
        >
          {recovery ? "Use my authenticator app" : "Use a recovery code"}
        </button>
        {onCancel && (
          <button type="button" className="cursor-pointer font-medium text-muted-foreground hover:text-foreground" onClick={onCancel}>
            {cancelLabel}
          </button>
        )}
      </div>
    </form>
  );
}

/** After signing in with a recovery code: say how many are left and where to make more. */
export function recoveryNotice(r: { recoveryCodeUsed?: boolean; recoveryCodesRemaining?: number }) {
  if (!r.recoveryCodeUsed) return;
  const n = r.recoveryCodesRemaining ?? 0;
  toast.warning(`You signed in with a recovery code. ${n} left.`, {
    description: n <= 3 ? "Create a new set in Settings → Profile so you don't get locked out." : "If you've lost your phone, move two-step to a new one in Settings → Profile.",
    duration: 10_000,
  });
}
