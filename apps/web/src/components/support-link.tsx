"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getSession, hardNavigate } from "@/lib/api";
import { isProtectedPath, signedInDestination } from "@/lib/session-hint";
import { checkSupportLink, rememberSupportNotice, settleSupportLink, signedInAccount, supportLinkToOpen, takeSupportNotice } from "@/lib/support-link";

let started = false;

/**
 * Opens a read-only support session from an Anvita console link (see lib/support-link.ts), on
 * whichever page the link landed: /home, or /login when nobody was signed in. Also shows the
 * message left by a support session that just ended.
 *
 * When someone is already signed in with their own account, they're asked first: a support link
 * sets their account aside, and only Anvita staff should be opening one.
 */
export function SupportLinkHandler() {
  const [state, setState] = useState<
    | null
    | { phase: "opening" }
    | { phase: "confirm"; workspaceName: string; account: string; start: () => void }
    | { phase: "failed"; title: string; message: string }
  >(null);

  useEffect(() => {
    const notice = takeSupportNotice();
    if (notice) toast.message(notice.title, { description: notice.description });

    const link = supportLinkToOpen();
    if (!link || started) return;
    started = true;
    setState({ phase: "opening" });
    void Promise.all([checkSupportLink(link), signedInAccount()]).then(([r, account]) => {
      if (!r.ok) {
        settleSupportLink();
        setState({ phase: "failed", title: r.title, message: r.message });
        return;
      }
      if (account !== null) {
        setState({ phase: "confirm", workspaceName: r.workspaceName, account, start: r.start });
        return;
      }
      open(r.start);
    });
  }, []);

  const open = (start: () => void) => {
    start();
    // A full load, so nothing from the previous session stays in memory.
    hardNavigate("/home");
  };

  const decline = () => {
    settleSupportLink();
    setState(null);
    rememberOrToast("Support session not opened", "You're still signed in with your own account.");
  };

  /** Signed in but parked on /login (the link arrived there): carry on into the app, keeping the message. */
  const rememberOrToast = (title: string, description: string) => {
    if (location.pathname === "/login" && getSession()) {
      rememberSupportNotice(title, description);
      hardNavigate(signedInDestination(new URLSearchParams(location.search).get("next")));
    } else toast.message(title, { description });
  };

  const dismiss = () => {
    setState(null);
    if (location.pathname === "/login" && getSession()) return hardNavigate(signedInDestination(new URLSearchParams(location.search).get("next")));
    // Nobody signed in on an app page: carry on to sign-in like any other visit.
    if (isProtectedPath(location.pathname) && !getSession()) hardNavigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  };

  if (!state) return null;
  if (state.phase === "opening")
    return (
      <div role="status" aria-live="polite" className="fixed inset-0 z-[60] flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm" data-testid="support-link-opening">
        <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-pop">
          <span className="flex size-11 items-center justify-center rounded-xl bg-saffron-soft text-saffron">
            <Eye className="size-5" />
          </span>
          <p className="text-[15px] font-semibold">Opening a read-only support session…</p>
          <p className="text-[13px] text-muted-foreground">Checking the link from the Anvita console.</p>
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  if (state.phase === "confirm")
    return (
      <Dialog open onOpenChange={(o) => !o && decline()}>
        <DialogContent className="max-w-md" data-testid="support-link-confirm">
          <span className="flex size-11 items-center justify-center rounded-xl bg-saffron-soft text-saffron">
            <Eye className="size-5" />
          </span>
          <DialogTitle className="mt-4">Open a support session for {state.workspaceName}?</DialogTitle>
          <DialogDescription className="mt-2">
            {state.account ? <>You&apos;re signed in as <span className="font-medium text-foreground">{state.account}</span>. </> : <>You&apos;re signed in to Medha. </>}
            This link opens {state.workspaceName} read-only for Anvita support. Your account is set aside and comes back when the support session ends.
          </DialogDescription>
          <p className="mt-2 text-[12.5px] text-muted-foreground">Only continue if you work at Anvita and opened this link from the Anvita console.</p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={decline}>Stay signed in</Button>
            <Button onClick={() => open(state.start)}>Open support session</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  return (
    <Dialog open onOpenChange={(o) => !o && dismiss()}>
      <DialogContent className="max-w-md" data-testid="support-link-error">
        <span className="flex size-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <TriangleAlert className="size-5" />
        </span>
        <DialogTitle className="mt-4">{state.title}</DialogTitle>
        <DialogDescription className="mt-2">{state.message}</DialogDescription>
        <p className="mt-2 text-[12.5px] text-muted-foreground">Nothing in this browser was changed.</p>
        <div className="mt-6 flex justify-end">
          <Button onClick={dismiss}>{getSession() ? "Continue to Medha" : "OK"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
