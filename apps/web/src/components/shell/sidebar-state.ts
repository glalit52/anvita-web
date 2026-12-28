"use client";
import { useCallback, useEffect, useState } from "react";

const KEY = "medha-sidebar";

/** Inline, pre-hydration: mark <html> when the desktop sidebar was left collapsed. */
export const SIDEBAR_PREPAINT = `try{if(localStorage.getItem("${KEY}")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;

function apply(collapsed: boolean) {
  const html = document.documentElement;
  if (collapsed) html.dataset.sidebar = "collapsed";
  else delete html.dataset.sidebar;
}

/** Desktop sidebar collapsed/expanded, remembered per browser. ⌘B / Ctrl+B toggles it. */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let saved = false;
    try {
      saved = localStorage.getItem(KEY) === "collapsed";
    } catch {}
    apply(saved); // also covers client-side navigation into the app, where the inline script doesn't run
    setCollapsed(saved);
    // Turn the width animation on only after the remembered state has painted.
    const id = requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset.sbAnim = "1")));
    return () => {
      cancelAnimationFrame(id);
      delete document.documentElement.dataset.sbAnim;
      delete document.documentElement.dataset.sidebar;
    };
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      apply(next);
      try {
        localStorage.setItem(KEY, next ? "collapsed" : "expanded");
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        const el = e.target as HTMLElement | null;
        if (el?.isContentEditable) return; // leave rich-text bold alone
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return [collapsed, toggle] as const;
}
