"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getSession, hardNavigate } from "@/lib/api";
import { isProtectedPath } from "@/lib/session-hint";
import { openSupportLink, settleSupportLink, supportLinkToOpen, takeSupportNotice } from "@/lib/support-link";

let started = false;

/**
 * Opens a read-only support session from an Anvita console link (see lib/support-link.ts), on
 * whichever page the link landed: /home, or /login when nobody was signed in. Also shows the
 * message left by a support session that just ended.
 */
export function SupportLinkHandler() {
  const [state, setState] = useState<null | { phase: "opening" } | { phase: "failed"; title: string; message: string }>(null);

  useEffect(() => {
    const notice = takeSupportNotice();
    if (notice) toast.message(notice.title, { description: notice.description });

    const link = supportLinkToOpen();
    if (!link || started) return;
    started = true;
    setState({ phase: "opening" });
    void openSupportLink(link).then((r) => {
      if (r.ok) {
        // A full load, so nothing from the previous session stays in memory.
        hardNavigate("/home");
        return;
      }
      settleSupportLink();
      setState({ phase: "failed", title: r.title, message: r.message });
    });
  }, []);

  const dismiss = () => {
    setState(null);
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
