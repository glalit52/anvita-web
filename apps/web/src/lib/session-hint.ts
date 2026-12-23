/**
 * A presence marker, not a credential: the browser keeps the real session (API tokens) in
 * localStorage, which the server-side proxy cannot read. This cookie only tells the proxy
 * whether to send someone to the app or to sign-in before the page loads. Every API call is
 * still authenticated with the tokens, and the client clears the marker whenever it finds
 * no session, so a stale or forged cookie only changes which page loads first.
 */
export const SESSION_HINT_COOKIE = "medha_signed_in";

/** Matches the API's refresh-token lifetime (REFRESH_TOKEN_TTL_DAYS, default 30); renewed on every refresh. */
export const SESSION_HINT_MAX_AGE = 30 * 86400;

/** Paths only a signed-in person can open. Anything else (landing, invites, SSO callback, 404s) stays public. */
export const PROTECTED_PREFIXES = ["/home", "/chat", "/jobs", "/workers", "/approvals", "/inbox", "/marketplace", "/integrations", "/knowledge", "/memory", "/analytics", "/settings", "/notifications", "/help", "/admin", "/onboarding"];

export function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Where to send a signed-in person: their `next` target when it's a safe in-app path, else /home. */
export function signedInDestination(next: string | null | undefined) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/home";
  try {
    const url = new URL(next, "https://medha.invalid");
    if (url.origin !== "https://medha.invalid") return "/home";
    if (url.pathname === "/" || url.pathname.startsWith("/login") || url.pathname.startsWith("/auth/")) return "/home";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/home";
  }
}

/** Write or clear the marker from the browser. */
export function writeSessionHint(signedIn: boolean) {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = signedIn
    ? `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${SESSION_HINT_MAX_AGE}; SameSite=Lax${secure}`
    : `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

export function hasSessionHint() {
  return typeof document !== "undefined" && document.cookie.split("; ").some((c) => c.startsWith(SESSION_HINT_COOKIE + "="));
}
