"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Chat history rail and preview pane sizes. Width and collapse choices persist per browser. */
export const HISTORY_MIN = 220;
export const HISTORY_MAX = 420;
export const HISTORY_DEFAULT = 288;
export const PREVIEW_MIN = 360;
export const PREVIEW_DEFAULT_RATIO = 0.46;

interface ChatLayout {
  /** The user's own choice on wide screens. */
  historyCollapsed: boolean;
  /** Collapsed for them because a preview opened on a narrower screen; undone when it closes. */
  autoCollapsed: boolean;
  historyWidth: number;
  /** null = default share of the chat area. */
  previewWidth: number | null;
  /** Drawer on screens too narrow for a rail. */
  drawerOpen: boolean;
  setHistoryCollapsed: (v: boolean) => void;
  setAutoCollapsed: (v: boolean) => void;
  setHistoryWidth: (w: number) => void;
  setPreviewWidth: (w: number | null) => void;
  setDrawerOpen: (v: boolean) => void;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const useChatLayout = create<ChatLayout>()(
  persist(
    (set) => ({
      historyCollapsed: false,
      autoCollapsed: false,
      historyWidth: HISTORY_DEFAULT,
      previewWidth: null,
      drawerOpen: false,
      setHistoryCollapsed: (v) => set({ historyCollapsed: v, autoCollapsed: false }),
      setAutoCollapsed: (v) => set({ autoCollapsed: v }),
      setHistoryWidth: (w) => set({ historyWidth: clamp(Math.round(w), HISTORY_MIN, HISTORY_MAX) }),
      setPreviewWidth: (w) => set({ previewWidth: w === null ? null : Math.round(w) }),
      setDrawerOpen: (v) => set({ drawerOpen: v }),
    }),
    {
      name: "medha-chat-layout",
      partialize: (s) => ({ historyCollapsed: s.historyCollapsed, historyWidth: s.historyWidth, previewWidth: s.previewWidth }),
    },
  ),
);

/** One button for every screen size: collapses the rail on wide screens, opens the drawer otherwise. */
export function toggleHistory() {
  const s = useChatLayout.getState();
  if (typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches) {
    s.setHistoryCollapsed(!(s.historyCollapsed || s.autoCollapsed));
  } else {
    s.setDrawerOpen(!s.drawerOpen);
  }
}
