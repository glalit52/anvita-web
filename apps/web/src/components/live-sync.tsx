"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ApiError, getSession, hardNavigate, isLive, setSession } from "@/lib/api";
import { connectEvents, disconnectEvents, flushBufferedEvents, hydrate, installLiveActions, load } from "@/lib/backend";
import { useApp } from "@/lib/store";
import { appById } from "@/lib/apps";
import { isProtectedPath } from "@/lib/session-hint";

let installed = false;

function userOf(jwt: string) {
  try {
    return (JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: string }).sub ?? "";
  } catch {
    return "";
  }
}

/**
 * Live mode only: guards signed-in routes, loads the workspace from the API once per session and
 * keeps it current over SSE. Renders nothing.
 */
export function LiveSync() {
  const pathname = usePathname();
  const router = useRouter();
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {

    if (!installed) {
      installLiveActions();
      installed = true;
    }
    const onSignedOut = () => {
      disconnectEvents();
      loadedFor.current = null;
      useApp.setState({ liveReady: false, liveError: null });
      setSession(null); // otherwise the sign-in page would see the old session and bounce straight back
      if (location.pathname === "/login") return;
      hardNavigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    };
    const onMfaRequired = () => {
      if (!location.pathname.startsWith("/settings/profile")) router.replace("/settings/profile?mfa=required");
    };
    window.addEventListener("anvita:signed-out", onSignedOut);
    window.addEventListener("anvita:mfa-required", onMfaRequired);
    return () => {
      window.removeEventListener("anvita:signed-out", onSignedOut);
      window.removeEventListener("anvita:mfa-required", onMfaRequired);
    };
  }, [router]);

  useEffect(() => {
    // Same list the proxy guards, so public pages (pricing, legal, invites) never bounce to sign-in.
    if (!isProtectedPath(pathname)) return;
    const s = getSession();
    if (!s) {
      setSession(null); // drops a stale sign-in marker so the proxy doesn't bounce back here
      hardNavigate(`/login?next=${encodeURIComponent(pathname + location.search)}`);
      return;
    }
    // One load per user + workspace (token refreshes must not trigger a reload).
    const key = `${userOf(s.accessToken)}:${s.workspaceId ?? ""}`;
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    // Subscribe first (events buffer until the snapshot lands) so nothing between the two is lost.
    connectEvents();
    useApp.setState({ liveError: null });
    hydrate()
      .then(flushBufferedEvents)
      .catch((e: Error) => {
        loadedFor.current = null;
        // Workspace requires two-step verification: load just the profile so it can be set up.
        if (e instanceof ApiError && e.code === "mfa_required") {
          void load.me().then(() => useApp.setState({ liveReady: true }));
          return;
        }
        useApp.setState({ liveError: e.message || "Something went wrong" });
        toast.error(`Couldn't load your workspace: ${e.message}`);
      });
  }, [pathname, router]);

  // Results of redirects back from OAuth providers.
  useEffect(() => {

    const q = new URLSearchParams(window.location.search);
    const connected = q.get("connected");
    const error = q.get("connect_error");
    const help = q.get("connect_help");
    if (!connected && !error) return;
    const name = appById[q.get("app") ?? ""]?.name ?? "the app";
    if (connected) toast.success(`${appById[connected]?.name ?? connected} connected — using your live account`);
    if (error && help) {
      // Signed in, but the provider needs a one-time setup step (e.g. enabling a Google API).
      toast.warning(`${name} is signed in, but needs one setup step`, {
        description: error.replace(/\s*https:\/\/\S+/g, " (link below)"),
        duration: 30_000,
        action: { label: "Enable API", onClick: () => window.open(help, "_blank", "noopener") },
      });
    } else if (error) toast.error(`Couldn't connect ${name}: ${error}`);
    q.delete("connected");
    q.delete("connect_error");
    q.delete("connect_help");
    q.delete("app");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  }, [pathname]);

  useEffect(() => () => disconnectEvents(), []);
  return null;
}
