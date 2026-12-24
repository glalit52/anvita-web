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

let session: Session | null = read();
// Keep the proxy's sign-in marker in step with what this browser actually holds
// (also covers sessions created before the marker existed).
if (typeof window !== "undefined" && hasSessionHint() !== !!session) writeSessionHint(!!session);

export function getSession() {
  return session;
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

/** Exchange the refresh token for a new pair; concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const s = session;
    if (!s?.refreshToken) return false;
    try {
      const res = await fetch(`${API_URL}/v1/auth/refresh`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
      if (!res.ok) {
        setSession(null);
        return false;
      }
      const b = (await res.json()) as { accessToken: string; refreshToken: string };
      setSession({ ...s, accessToken: b.accessToken, refreshToken: b.refreshToken });
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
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
    if (await refreshSession()) return api<T>(method, path, body, false);
    if (typeof window !== "undefined") window.dispatchEvent(new Event("anvita:signed-out"));
  }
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

export async function loginMfa(mfaToken: string, code: string) {
  const r = await api<AuthResponse>("POST", "/auth/mfa", { mfaToken, code });
  setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaces[0]?.id ?? null });
  return r;
}

/** Swap in upgraded tokens for the current session (e.g. after turning on two-step verification). */
export function replaceTokens(accessToken: string, refreshToken: string) {
  if (session) setSession({ ...session, accessToken, refreshToken });
}

export async function signup(input: { name: string; email: string; password: string; workspaceName: string }) {
  const r = await api<AuthResponse>("POST", "/auth/signup", input);
  setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, workspaceId: r.workspaceId ?? r.workspaces[0]?.id ?? null });
  return r;
}

export async function acceptInvite(token: string, password: string, name?: string) {
  const r = await api<AuthResponse>("POST", "/auth/accept-invite", { token, password, name });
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
  const s = session;
  setSession(null);
  if (s?.refreshToken) await api("POST", "/auth/logout", { refreshToken: s.refreshToken }).catch(() => {});
}

/** Server ids are global, so client-generated ids must be unguessable enough not to collide. */
export function clientId(prefix: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `${prefix}-${Array.from(bytes, (b) => "0123456789abcdefghjkmnpqrstvwxyz"[b & 31]).join("")}`;
}

// ─── Medha support sessions (platform staff) ─────────────────────────────────
// A staff member with an approved support grant views the tenant's workspace read-only. Their own
// session is set aside meanwhile and restored when they end the support session.

const STAFF_KEY = "anvita-staff-session-v1";

export interface SupportSessionInfo {
  workspaceName: string;
  expiresAt: string;
}

export function supportSession(): SupportSessionInfo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STAFF_KEY);
    return raw ? (JSON.parse(raw) as { info: SupportSessionInfo }).info : null;
  } catch {
    return null;
  }
}

export function startSupportSession(accessToken: string, workspaceId: string, info: SupportSessionInfo) {
  const staff = session;
  try {
    localStorage.setItem(STAFF_KEY, JSON.stringify({ staff, info }));
  } catch {
    // without storage the staff member signs in again afterwards
  }
  setSession({ accessToken, refreshToken: "", workspaceId });
}

export function endSupportSession() {
  try {
    const raw = localStorage.getItem(STAFF_KEY);
    localStorage.removeItem(STAFF_KEY);
    setSession(raw ? ((JSON.parse(raw) as { staff: Session | null }).staff ?? null) : null);
  } catch {
    setSession(null);
  }
}
