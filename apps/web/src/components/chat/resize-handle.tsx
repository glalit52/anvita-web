"use client";
import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Vertical drag handle between two panes. Drag with the mouse or touch, use ←/→ (Shift for
 * bigger steps) from the keyboard, double-click to reset. `onResize` gets the total pointer
 * travel since the drag started, so callers resize from the width they had at drag start.
 */
export function ResizeHandle({
  label,
  value,
  min,
  max,
  onStart,
  onResize,
  onStep,
  onReset,
  className,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onStart: () => void;
  onResize: (dx: number) => void;
  onStep: (dx: number) => void;
  onReset: () => void;
  className?: string;
}) {
  const start = useRef<number | null>(null);
  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    if (start.current === null) return;
    start.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
    delete document.documentElement.dataset.resizing;
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      tabIndex={0}
      title={`${label} — drag to resize, double-click to reset`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        start.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
        // Iframes (app previews) would otherwise swallow the pointer mid-drag.
        document.documentElement.dataset.resizing = "true";
        onStart();
      }}
      onPointerMove={(e) => start.current !== null && onResize(e.clientX - start.current)}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        onStep((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 64 : 16));
      }}
      className={cn(
        "group relative z-10 w-0 shrink-0 cursor-col-resize touch-none outline-none",
        "before:absolute before:inset-y-0 before:-left-1.5 before:w-3 before:content-['']",
        "after:absolute after:inset-y-0 after:-left-px after:w-0.5 after:bg-transparent after:transition-colors after:content-[''] hover:after:bg-primary/50 focus-visible:after:bg-primary group-active:after:bg-primary",
        className,
      )}
    />
  );
}
