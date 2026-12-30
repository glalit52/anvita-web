"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** How close to the bottom (px) still counts as "at the bottom". */
const NEAR = 80;

/**
 * Keeps a scrolling transcript pinned to its newest content while it grows (streamed text, new
 * blocks, images loading), as long as the reader is at the bottom. Scrolling up to read unpins it
 * until they come back down or jump to the latest. `resetKey` (the conversation) pins it again;
 * `ready` says the scroll area is on screen (it can mount after the first render).
 */
export function useStickToBottom<S extends HTMLElement, C extends HTMLElement>(resetKey: string, ready = true) {
  const scrollRef = useRef<S>(null);
  const contentRef = useRef<C>(null);
  const pinned = useRef(true);
  const programmatic = useRef(false);
  const [atBottom, setAtBottom] = useState(true);

  const toBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    pinned.current = true;
    setAtBottom(true);
    programmatic.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    // A smooth scroll fires several scroll events; ignore them until it settles.
    window.setTimeout(() => (programmatic.current = false), smooth ? 400 : 50);
  }, []);

  // The reader's own scrolling decides whether to stay pinned.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const near = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR;
      if (programmatic.current && !near) return;
      pinned.current = near;
      setAtBottom(near);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [ready]);

  // Content grew or shrank: follow it if pinned. Instant, so streaming text doesn't lag or jitter.
  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || !content || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!pinned.current) {
        setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR);
        return;
      }
      programmatic.current = true;
      el.scrollTop = el.scrollHeight;
      window.setTimeout(() => (programmatic.current = false), 50);
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [ready]);

  // A different conversation opens at its newest message.
  useEffect(() => {
    if (ready) toBottom(false);
  }, [resetKey, ready, toBottom]);

  return { scrollRef, contentRef, atBottom, toBottom };
}
