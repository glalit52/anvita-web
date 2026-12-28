"use client";
import { hasSessionHint, writeSessionHint } from "./session-hint";

// An empty production origin supports a same-origin /v1 reverse proxy.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "")).replace(/\/$/, "");

export function isLive() {
  return true;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Structured error details from the API (validation issues, SSO login URL…). */
    public details?: unknown,
  ) {
    super(message);
  }
}

interface Session {
  accessToken: string;
  refreshToken: string;
  workspaceId?: string | null;
}

const KEY = "anvita-session-v1";

function read(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function storageAvailable() {
  try {
    localStorage.getItem(KEY);
    return true;
  } catch {
    return false;
  }
}

let session: Session | null = read();
// Keep the proxy's sign-in marker in step with what this browser actually holds
// (also covers sessions created before the marker existed).
if (typeof window !== "undefined" && hasSessionHint() !== !!session) writeSessionHint(!!session);

// Another tab signed in, refreshed its tokens or signed out: follow it, so this tab never
// sends a refresh token that was already rotated (the API treats that as theft and ends every session).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY && e.key !== null) return;
    session = read();
  });
}

export function getSession() {
  return session;
}

/**
 * Full page load to `path`. Used whenever the browser crosses between signed out and signed in:
 * Next's client router may still hold pages it prefetched under the other state (an app page
 * cached as "redirect to sign-in"), and a client-side push would replay that stale redirect.
 */
export function hardNavigate(path: string, replace = true) {
  if (typeof window === "undefined") return;
  if (replace) window.location.replace(path);
  else window.location.assign(path);
}

export function setSession(s: Session | null) {
  session = s;
  writeSessionHint(!!s);
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    // storage unavailable (private mode) — keep the in-memory session
  }
}

let refreshing: Promise<boolean> | null = null;

/**
 * Exchange the refresh token for a new pair. Concurrent callers in this tab share one request,
 * and tabs take turns (Web Locks), each first adopting tokens another tab already refreshed.
 * Returns false only when there is no usable session; network failures keep the session.
 */
export function refreshSession(): Promise<boolean> {
  const run = async () => {
    const stale = session?.accessToken;
    const stored = storageAvailable() ? read() : session;
    if (!stored) {
      session = null;
      return false; // signed out in another tab
    }
    if (stored.accessToken !== stale) {
      session = stored; // another tab refreshed already: use its tokens
      return true;
    }
    // Read-only support sessions have no refresh token: they simply end when their token expires.
    if (!stored.refreshToken) return false;
    return exchange(stored);
  };
  if (refreshing) return refreshing;
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  // LockManager's typings wrap the callback's promise; at runtime it resolves to run()'s boolean.
  const pending = locks ? (locks.request("medha-session-refresh", run) as unknown as Promise<boolean>) : run();
  refreshing = pending.finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function exchange(s: Session): Promise<boolean> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1/auth/refresh`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
  } catch {
    return false; // offline: keep the session, the next call tries again
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    setSession(null); // the API rejected this session
    return false;
  }
  if (!res.ok) return false; // 429 / 5xx (rate limit, API restarting): keep the session
  const b = (await res.json()) as { accessToken: string; refreshToken: string };
  setSession({ ...s, accessToken: b.accessToken, refreshToken: b.refreshToken });
  return true;
}

export type Body = Record<string, unknown> | unknown[] | FormData | undefined;

export async function api<T = any>(method: string, path: string, body?: Body, retry = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (session?.accessToken) headers.authorization = `Bearer ${session.accessToken}`;
  if (session?.workspaceId) headers["x-workspace-id"] = session.workspaceId;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["content-type"] = "application/json";
  const res = await fetch(`${API_URL}/v1${path}`, { method, headers, body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body) });
  if (res.status === 401 && retry && session?.refreshToken && !path.startsWith("/auth/")) {
    const ok = await refreshSession();
    if (ok && session) return api<T>(method, path, body, false);
    // Only a session the API actually rejected signs this browser out.
    if (!session && typeof window !== "undefined") window.dispatchEvent(new Event("anvita:signed-out"));
  }
  // The API stopped accepting the support token (expired, revoked by the owner, or ended in the console).
  if (res.status === 401 && supportSession()) notifySupportEnded();
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : undefined;
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | undefined)?.error;
    const detail = Array.isArray(err?.details) ? (err.details[0] as { message?: string } | undefined)?.message : undefined;
    // Workspace security policies: expired/revoked sessions sign out; MFA sends people to set it up.
    if (typeof window !== "undefined") {
      if (res.status === 401 && (err?.code === "session_expired" || err?.code === "session_revoked")) window.dispatchEvent(new Event("anvita:signed-out"));
      if (res.status === 403 && err?.code === "mfa_required") window.dispatchEvent(new Event("anvita:mfa-required"));
    }
    throw new ApiError(res.status, err?.code ?? "error", detail ? `${err?.message}: ${detail}` : (err?.message ?? `Request failed (${res.status})`), err?.details);
  }
  return data as T;
}

/** Authenticated binary download (artifacts). */
export async function apiBlob(path: string, retry = true): Promise<Blob> {
  const headers: Record<string, string> = {};
  if (session?.accessToken) headers.authorization = `Bearer ${session.accessToken}`;
  if (session?.workspaceId) headers["x-workspace-id"] = session.workspaceId;
  const res = await fetch(`${API_URL}/v1${path}`, { headers });
  if (res.status === 401 && retry && (await refreshSession())) return apiBlob(path, false);
  if (res.status === 401 && supportSession()) notifySupportEnded();
  if (!res.ok) throw new ApiError(res.status, "error", `Download failed (${res.status})`);
  return res.blob();
}

export const get = <T = any>(path: string) => api<T>("GET", path);
export const post = <T = any>(path: string, body: Body = {}) => api<T>("POST", path, body);
export const patch = <T = any>(path: string, body: Body) => api<T>("PATCH", path, body);
export const put = <T = any>(path: string, body: Body) => api<T>("PUT", path, body);
export const del = <T = any>(path: string) => api<T>("DELETE", path);

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: { id: string; name: string; email: string };
  workspaces: { id: string; name: string; role: string }[];
  workspaceId?: string;
}

/** Password sign-in. With two-step verification on, returns `{ mfaToken }` for `loginMfa`. */
export async function login(email: string, password: string): Promise<AuthResponse | { mfaRequired: true; mfaToken: string }> {
  const r = await api<AuthResponse & { mfaRequired?: boolean; mfaToken?: string }>("POST", "/auth/login", { email, password });
  if (r.mfaRequired && r.mfaToken) return { mfaRequired: true, mfaToken: r.mfaToken };
  setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaces[0]?.id ?? null });
  return r;
}

export interface MfaResult extends AuthResponse {
  /** Where a Google / Microsoft sign-in was heading. */
  redirect?: string;
  recoveryCodeUsed?: boolean;
  recoveryCodesRemaining?: number;
}

/** Second sign-in step (after a password, Google / Microsoft, or joining a workspace). */
export async function loginMfa(mfaToken: string, code: string) {
  const r = await api<MfaResult>("POST", "/auth/mfa", { mfaToken, code });
  setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaceId ?? r.workspaces[0]?.id ?? null });
  return r;
}

/** Swap in upgraded tokens for the current session (e.g. after turning on two-step verification). */
export function replaceTokens(accessToken: string, refreshToken: string) {
  if (session) setSession({ ...session, accessToken, refreshToken });
}

// ─── Email verification ───

/** The API's answer when an address still has to be confirmed (sign-up, invite, or a 403 on sign-in). */
export interface VerificationPending { verificationRequired: true; email: string; emailSent: boolean; delivery: "email" | "unavailable"; expiresInHours: number }

export function isVerificationPending(r: unknown): r is VerificationPending {
  return !!r && typeof r === "object" && (r as { verificationRequired?: unknown }).verificationRequired === true;
}

/** Sign-in refused because the address isn't confirmed yet: the details say where the link went. */
export function verificationFromError(e: unknown): VerificationPending | null {
  return e instanceof ApiError && e.code === "email_not_verified" && isVerificationPending(e.details) ? e.details : null;
}

/** Remembers the address (unmasked) for the "send it again" button on /verify-email, for this tab only. */
export const VERIFY_EMAIL_KEY = "medha-verify-email";

/** Where /verify-email should go, with the masked address the API returned. */
export function verifyEmailPath(p: Pick<VerificationPending, "email" | "emailSent" | "delivery">, email?: string, next?: string | null) {
  if (email) sessionStorage.setItem(VERIFY_EMAIL_KEY, email);
  const q = new URLSearchParams({ email: p.email, sent: p.emailSent ? "1" : "0", delivery: p.delivery });
  if (next) q.set("next", next);
  return `/verify-email?${q}`;
}

export type VerifyEmailResult =
  | (AuthResponse & { verified: true; signedIn: true; workspaceId: string; redirect: string })
  | { verified: true; signedIn: false; loginUrl: string };

/** Confirm the address from the emailed link. Usually signs the person in straight away. */
export async function verifyEmail(token: string): Promise<VerifyEmailResult> {
  const r = await api<VerifyEmailResult>("POST", "/auth/email/verify", { token });
  if (r.signedIn) setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaceId ?? r.workspaces[0]?.id ?? null });
  return r;
}

/** Send the link again. Answers the same whether or not the address has an account. */
export function resendVerification(email: string) {
  return api<{ ok: true; delivery: "email" | "unavailable" }>("POST", "/auth/email/resend", { email });
}

/** Create an account. New accounts confirm their email first, so this usually returns `VerificationPending`. */
export async function signup(input: { name: string; email: string; password: string; workspaceName: string }): Promise<(AuthResponse & { joinedExisting?: boolean }) | VerificationPending> {
  const r = await api<(AuthResponse & { joinedExisting?: boolean }) | VerificationPending>("POST", "/auth/signup", input);
  if (isVerificationPending(r)) return r;
  setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaceId ?? r.workspaces[0]?.id ?? null });
  return r;
}

export async function acceptInvite(token: string, password: string, name?: string): Promise<AuthResponse | VerificationPending | { mfaRequired: true; mfaToken: string; workspaceId: string }> {
  const r = await api<AuthResponse | VerificationPending | { mfaRequired: true; mfaToken: string; workspaceId: string }>("POST", "/auth/accept-invite", { token, password, name });
  if (isVerificationPending(r) || "mfaRequired" in r) return r;
  setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaceId ?? null });
  return r;
}

// ─── Forgot / reset password ───

export interface ForgotPasswordResult { ok: true; delivery: "email" | "unavailable"; expiresInMinutes: number }

/** Ask for a reset email. Answers the same whether or not the account exists. */
export function requestPasswordReset(email: string) {
  return api<ForgotPasswordResult>("POST", "/auth/password/forgot", { email });
}

/** Validate a reset link before showing the form; resolves to the (masked) account email. */
export function checkResetToken(token: string) {
  return api<{ email: string; mfaEnabled: boolean }>("POST", "/auth/password/reset/check", { token });
}

/** Set the new password. The API signs the account out everywhere, so drop this browser's session too. */
export async function resetPassword(token: string, password: string) {
  await api<void>("POST", "/auth/password/reset", { token, password });
  setSession(null);
}

/**
 * Change the password while signed in. The API signs out every other device and returns fresh
 * tokens for this one; resolves to how many other sessions were signed out.
 */
export async function changePassword(currentPassword: string, newPassword: string) {
  const r = await api<{ accessToken: string; refreshToken: string; signedOutSessions: number }>("POST", "/me/password", { currentPassword, newPassword });
  replaceTokens(r.accessToken, r.refreshToken);
  return r.signedOutSessions;
}

/** Work in another of my workspaces from now on (the next requests send its id). */
export function switchWorkspace(workspaceId: string | null) {
  if (!session) return;
  setSession({ ...session, workspaceId });
}

/**
 * Delete my account. Confirmed with the password, or the email address for SSO-only accounts.
 * The API ends every session, so this browser's is dropped too.
 */
export async function deleteAccount(confirm: { password?: string; confirmEmail?: string }) {
  const r = await api<{ deleted: true; workspacesScheduledForDeletion: string[]; workspacesLeft: number }>("POST", "/me/delete", confirm);
  setSession(null);
  return r;
}

/** Download this workspace's data as a JSON file (admins and owners). */
export async function downloadWorkspaceExport(slug: string) {
  const blob = await apiBlob("/workspace/export");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `medha-${slug || "workspace"}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function logout() {
  // Signing out during a support session also signs out the account that was set aside for it.
  const s = takeSupportSession()?.staff ?? session;
  setSession(null);
  if (s?.refreshToken) await api("POST", "/auth/logout", { refreshToken: s.refreshToken }).catch(() => {});
}

/** Server ids are global, so client-generated ids must be unguessable enough not to collide. */
export function clientId(prefix: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `${prefix}-${Array.from(bytes, (b) => "0123456789abcdefghjkmnpqrstvwxyz"[b & 31]).join("")}`;
}

// ─── Medha support sessions (platform staff) ─────────────────────────────────
// Anvita staff with an approved support grant open the client app from the Anvita console with a
// short-lived, read-only token (see components/support-link.tsx). Whoever was signed in to this
// browser is set aside meanwhile and restored when the support session ends.

/** localStorage key holding the set-aside session and the support session's details. */
export const SUPPORT_STORAGE_KEY = "anvita-staff-session-v1";

export interface SupportSessionInfo {
  workspaceName: string;
  expiresAt: string;
}

interface StoredSupport {
  staff: Session | null;
  info: SupportSessionInfo;
}

function readSupport(): StoredSupport | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SUPPORT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSupport) : null;
  } catch {
    return null;
  }
}

/** Removes the support-session record and returns it (with the session set aside for it). */
function takeSupportSession(): StoredSupport | null {
  const stored = readSupport();
  try {
    localStorage.removeItem(SUPPORT_STORAGE_KEY);
  } catch {
    // storage unavailable
  }
  return stored;
}

export function supportSession(): SupportSessionInfo | null {
  return readSupport()?.info ?? null;
}

export function startSupportSession(accessToken: string, workspaceId: string, info: SupportSessionInfo) {
  // Opening a second support link keeps the account that was set aside for the first one.
  const existing = readSupport();
  const staff = existing ? existing.staff : session;
  try {
    localStorage.setItem(SUPPORT_STORAGE_KEY, JSON.stringify({ staff, info } satisfies StoredSupport));
  } catch {
    // without storage the staff member signs in again afterwards
  }
  setSession({ accessToken, refreshToken: "", workspaceId });
}

/** Ends the support session in this browser. Returns true when a signed-in account was restored. */
export function endSupportSession(): boolean {
  const stored = takeSupportSession();
  setSession(stored?.staff ?? null);
  return !!stored?.staff;
}

/** Seconds-since-epoch expiry of a JWT, or null if it can't be read. */
export function tokenExpiry(jwt: string): number | null {
  try {
    const payload = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

/** True in a support session whose token has expired (the API no longer accepts it). */
export function supportSessionExpired() {
  if (!supportSession() || !session) return false;
  const exp = tokenExpiry(session.accessToken);
  return exp !== null && exp * 1000 <= Date.now();
}

let supportEndedSent = false;
/** Tells the app (LiveSync) that the support session stopped working, once per page. */
export function notifySupportEnded() {
  if (supportEndedSent || typeof window === "undefined") return;
  supportEndedSent = true;
  window.dispatchEvent(new Event("anvita:support-ended"));
}
