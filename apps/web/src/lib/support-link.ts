"use client";
import { useEffect, useState } from "react";
import { API_URL, endSupportSession, getSession, hardNavigate, startSupportSession, supportSession, tokenExpiry, type SupportSessionInfo } from "./api";

/**
 * Support links from the Anvita console:
 *   <client app>/home#support_token=<token>&workspace=<id>&name=<workspace name>&expires=<ISO or empty>
 *
 * The token is a short-lived, read-only support token for one approved support grant (signed by the
 * API's ops support-grants token route). Fragments never reach the server, and `SUPPORT_LINK_CAPTURE`
 * (an inline script in the root layout) moves the parameters into memory and strips the hash before
 * any other script runs, so the token never sits in the address bar, history, logs or analytics.
 * When nobody is signed in, the sign-in redirect keeps the fragment, so the link lands on /login and
 * is handled there just the same.
 */
export interface SupportLink {
  token: string;
  workspace: string;
  name: string;
  expires: string;
}

declare global {
  interface Window {
    __medhaSupportLink?: SupportLink;
  }
}

/** Runs before hydration (see app/layout.tsx). Keep it dependency-free ES5. */
export const SUPPORT_LINK_CAPTURE = `(function(){try{var h=location.hash;if(!h||h.length<2)return;var p=new URLSearchParams(h.slice(1));if(!p.has("support_token"))return;window.__medhaSupportLink={token:p.get("support_token")||"",workspace:p.get("workspace")||"",name:p.get("name")||"",expires:p.get("expires")||""};history.replaceState(history.state,"",location.pathname+location.search);}catch(e){}})();`;

/** Fallback for a link the inline script didn't see (e.g. scripts blocked): read and clear the hash now. */
function fromHash(): SupportLink | null {
  try {
    const p = new URLSearchParams(window.location.hash.slice(1));
    if (!p.has("support_token")) return null;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    return { token: p.get("support_token") ?? "", workspace: p.get("workspace") ?? "", name: p.get("name") ?? "", expires: p.get("expires") ?? "" };
  } catch {
    return null;
  }
}

let link: SupportLink | null | undefined;
let settled = false;

function current(): SupportLink | null {
  if (typeof window === "undefined") return null;
  if (link === undefined) {
    link = window.__medhaSupportLink ?? fromHash();
    delete window.__medhaSupportLink;
  }
  return link;
}

/** True from page load until the support link on this page has been opened or rejected. Route guards wait meanwhile. */
export function supportLinkPending() {
  return !settled && !!current();
}

/** The support link this page was opened with, until it has been dealt with. */
export function supportLinkToOpen() {
  return settled ? null : current();
}

/** The link was rejected: route guards and the workspace load carry on as usual. */
export function settleSupportLink() {
  settled = true;
  link = null;
  window.dispatchEvent(new Event("anvita:support-link-settled"));
}

type LinkProblem = { ok: false; title: string; message: string };
/** A checked link, not yet opened: `start()` switches this browser into the support session. */
export type CheckResult = { ok: true; workspaceName: string; start: () => void } | LinkProblem;

const EXPIRED: LinkProblem = { ok: false, title: "This support link has expired", message: "Support sessions are short-lived. Start a new session from the Anvita console." };
const INVALID: LinkProblem = { ok: false, title: "This support link isn't valid", message: "It's incomplete or was changed after the Anvita console created it. Open the session from the console again." };

function payloadOf(token: string): Record<string, unknown> | null {
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Checks the link, confirms with the API that the token is a live, read-only support session for
 * that workspace, then switches this browser to it (setting aside whoever was signed in).
 */
export async function checkSupportLink(l: SupportLink): Promise<CheckResult> {
  const p = payloadOf(l.token);
  if (!p || p.typ !== "support" || !l.workspace || (typeof p.ws === "string" && p.ws !== l.workspace)) return INVALID;
  const exp = tokenExpiry(l.token);
  const linkExpiry = l.expires ? Date.parse(l.expires) : null;
  if (linkExpiry !== null && Number.isNaN(linkExpiry)) return INVALID;
  const ends = Math.min(exp !== null ? exp * 1000 : Infinity, linkExpiry ?? Infinity);
  if (ends <= Date.now() + 5_000) return EXPIRED;

  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1/me`, { headers: { authorization: `Bearer ${l.token}` }, cache: "no-store" });
  } catch {
    return { ok: false, title: "Couldn't reach Medha", message: "Check your connection, then open the session from the Anvita console again." };
  }
  if (res.status === 401) return { ok: false, title: "This support session has ended", message: "It expired, the workspace owner revoked it, or it was ended in the Anvita console. Start a new one from the console." };
  const body = (await res.json().catch(() => null)) as { error?: { message?: string }; support?: { readOnly?: boolean }; currentWorkspaceId?: string; workspaces?: { id: string; name: string }[] } | null;
  if (!res.ok) return { ok: false, title: "Couldn't open the support session", message: body?.error?.message ?? `Medha answered with an error (${res.status}). Try again from the Anvita console.` };
  if (!body?.support?.readOnly || body.currentWorkspaceId !== l.workspace) return INVALID;

  const info: SupportSessionInfo = {
    workspaceName: l.name.trim() || body.workspaces?.find((w) => w.id === l.workspace)?.name || "this workspace",
    expiresAt: new Date(Number.isFinite(ends) ? ends : Date.now() + 3_600_000).toISOString(),
  };
  return { ok: true, workspaceName: info.workspaceName, start: () => startSupportSession(l.token, l.workspace, info) };
}

/**
 * Who is signed in to Medha in this browser with their own account (not a support session), or null.
 * A support link would set that account aside, so the person is asked first. Returns the name or
 * email to show, or "" when someone is signed in but /me couldn't be read.
 */
export async function signedInAccount(): Promise<string | null> {
  const s = getSession();
  if (!s?.accessToken || supportSession()) return null;
  try {
    const res = await fetch(`${API_URL}/v1/me`, { headers: { authorization: `Bearer ${s.accessToken}` }, cache: "no-store" });
    if (!res.ok) return "";
    const me = (await res.json().catch(() => null)) as { name?: string; email?: string; user?: { name?: string; email?: string } } | null;
    const u = me?.user ?? me;
    return u?.name && u?.email ? `${u.name} (${u.email})` : (u?.email ?? u?.name ?? "");
  } catch {
    return "";
  }
}

// ─── Ending ───

const NOTICE_KEY = "medha-support-notice";

/** A message to show after the next full page load (support sessions end with one). */
export function rememberSupportNotice(title: string, description: string) {
  try {
    sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ title, description }));
  } catch {
    // storage unavailable: no message, nothing else lost
  }
}

export function takeSupportNotice(): { title: string; description: string } | null {
  try {
    const raw = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return raw ? (JSON.parse(raw) as { title: string; description: string }) : null;
  } catch {
    return null;
  }
}

/**
 * Leave the support session: restore whoever was signed in before (or go to sign-in) with a full
 * page load, so nothing from the customer's workspace stays in memory.
 */
export function leaveSupportSession(reason: "ended" | "expired") {
  const restored = endSupportSession();
  rememberSupportNotice(
    reason === "expired" ? "The support session has ended" : "Support session ended",
    `${reason === "expired" ? "Its access expired or was revoked. " : ""}${restored ? "You're back in your own account." : "This browser has left the customer's workspace."}`,
  );
  hardNavigate(restored ? "/home" : "/login");
}

/** The current support session (read after mount, so server and client render the same first). */
export function useSupportSession() {
  const [info, setInfo] = useState<SupportSessionInfo | null>(null);
  useEffect(() => setInfo(supportSession()), []);
  return info;
}
