import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_HINT_COOKIE, isProtectedPath, signedInDestination } from "@/lib/session-hint";

/**
 * Route guard that runs before any page renders:
 * - signed-in people never see /login (or sign-up); they go to `next` or /home
 * - signed-out people opening an app page go to /login?next=<that page>
 * - /login?signout=1 always loads (that's how signing out works) and drops the marker
 * Real authentication is the API's job; see lib/session-hint.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const signedIn = request.cookies.get(SESSION_HINT_COOKIE)?.value === "1";

  if (pathname === "/login") {
    if (searchParams.has("signout")) {
      const res = NextResponse.next();
      res.cookies.delete(SESSION_HINT_COOKIE);
      return res;
    }
    if (signedIn) return redirect(request, signedInDestination(searchParams.get("next")));
    return NextResponse.next();
  }

  if (isProtectedPath(pathname) && !signedIn) {
    const to = new URL("/login", request.url);
    to.searchParams.set("next", pathname + search);
    return redirect(request, to.pathname + to.search);
  }

  return NextResponse.next();
}

function redirect(request: NextRequest, path: string) {
  const res = NextResponse.redirect(new URL(path, request.url));
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  // Only the sign-in page and app pages; static files, the landing page, invites and the SSO callback skip the proxy.
  matcher: [
    "/login",
    "/home/:path*", "/chat/:path*", "/jobs/:path*", "/workers/:path*", "/approvals/:path*", "/inbox/:path*",
    "/marketplace/:path*", "/integrations/:path*", "/knowledge/:path*", "/memory/:path*", "/analytics/:path*",
    "/settings/:path*", "/notifications/:path*", "/help/:path*", "/admin/:path*", "/onboarding/:path*",
  ],
};
