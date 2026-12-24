"use client";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { retryHydrate } from "@/lib/backend";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

/** One grey placeholder block. Pulses unless the visitor prefers reduced motion. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)} {...props} />;
}

/** Wraps a skeleton region so screen readers hear "Loading…" once instead of nothing. */
export function Loading({ className, label = "Loading…", children }: { className?: string; label?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Matches the `Stat` tiles. */
export function StatTilesSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <Loading className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>
      {range(count).map((i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-4 shadow-soft">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-6 w-16" />
          <Skeleton className="mt-2 h-3 w-28" />
        </div>
      ))}
    </Loading>
  );
}

/** Rows of avatar + two lines + a trailing pill: chat history, approvals, inbox, notifications, runs. */
export function ListSkeleton({ rows = 5, avatar = true, trailing = true, dense, className, label }: { rows?: number; avatar?: boolean; trailing?: boolean; dense?: boolean; className?: string; label?: string }) {
  return (
    <Loading className={cn("flex flex-col", dense ? "gap-1" : "gap-2", className)} label={label}>
      {range(rows).map((i) => (
        <div key={i} className={cn("flex items-center gap-3", dense ? "px-2 py-2" : "rounded-xl border border-border p-3")}>
          {avatar && <Skeleton className={cn("shrink-0 rounded-lg", dense ? "size-6" : "size-8")} />}
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            {!dense && <Skeleton className="mt-2 h-3" style={{ width: `${30 + ((i * 23) % 30)}%` }} />}
          </div>
          {trailing && <Skeleton className="h-5 w-14 shrink-0 rounded-full" />}
        </div>
      ))}
    </Loading>
  );
}

/** Matches the `Table` primitive: a header row plus body rows. */
export function TableSkeleton({ rows = 6, cols = 4, className, label }: { rows?: number; cols?: number; className?: string; label?: string }) {
  return (
    <Loading className={cn("w-full overflow-hidden", className)} label={label}>
      <div className="flex gap-4 border-b border-border px-4 py-3">
        {range(cols).map((c) => (
          <Skeleton key={c} className="h-3 flex-1" style={{ maxWidth: c === 0 ? 160 : 96 }} />
        ))}
      </div>
      {range(rows).map((r) => (
        <div key={r} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-0">
          {range(cols).map((c) => (
            <Skeleton key={c} className="h-3.5 flex-1" style={{ maxWidth: c === 0 ? 220 - ((r * 29) % 70) : 110 - ((r * 13 + c * 7) % 40) }} />
          ))}
        </div>
      ))}
    </Loading>
  );
}

/** Cards in a grid: Workers, knowledge bases, connectors, skills. */
export function CardGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <Loading className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-3", className)}>
      {range(count).map((i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="flex-1">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="mt-4 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-12 rounded-full" />
          </div>
        </div>
      ))}
    </Loading>
  );
}

/** A card-sized block: charts and big panels. */
export function PanelSkeleton({ className }: { className?: string }) {
  return (
    // The body block fills whatever height the caller gives the card (and is 10rem tall when it gives none),
    // so it never spills out of a shorter card.
    <Loading className={cn("flex flex-col overflow-hidden rounded-xl border border-border bg-card p-5 shadow-soft", className)}>
      <Skeleton className="h-4 w-40 max-w-full shrink-0" />
      <Skeleton className="mt-2 h-3 w-56 max-w-full shrink-0" />
      <Skeleton className="mt-5 min-h-0 w-full flex-[1_1_10rem] rounded-lg" />
    </Loading>
  );
}

/** A settings card of rows (title + description on the left, a control on the right), like SettingRow. */
export function SettingRowsSkeleton({ rows = 2, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-soft", className)}>
      {range(rows).map((i) => (
        <div key={i} className="flex flex-col gap-3 border-b border-border px-5 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5 w-36 max-w-full" />
            <Skeleton className="mt-2 h-3 w-full max-w-md" />
          </div>
          <Skeleton className="h-8 w-28 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/** Settings-style form: label/value rows. */
export function FormSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <Loading className={cn("flex flex-col gap-5", className)}>
      {range(rows).map((i) => (
        <div key={i}>
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-2 h-9 w-full max-w-md rounded-lg" />
        </div>
      ))}
    </Loading>
  );
}

/** A chat transcript: alternating user and assistant bubbles. */
export function ThreadSkeleton({ className }: { className?: string }) {
  return (
    <Loading className={cn("mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8", className)} label="Loading conversation…">
      <div className="flex justify-end">
        <Skeleton className="h-10 w-2/3 rounded-2xl" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="size-7 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-10/12" />
          <Skeleton className="h-3.5 w-7/12" />
          <Skeleton className="mt-3 h-24 w-full rounded-xl" />
        </div>
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-8 w-1/2 rounded-2xl" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="size-7 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-9/12" />
          <Skeleton className="h-3.5 w-6/12" />
        </div>
      </div>
    </Loading>
  );
}

/** Shown instead of an empty state when a request failed. */
export function LoadError({ message, onRetry, className, compact }: { message?: string | null; onRetry: () => void; className?: string; compact?: boolean }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-danger/40 text-center", compact ? "p-5" : "p-10", className)}>
      <div className="flex size-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
        <TriangleAlert className="size-5" />
      </div>
      <div>
        <p className="font-medium">Couldn't load this</p>
        <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">{message || "Check your connection and try again."}</p>
      </div>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RotateCw /> Retry
      </Button>
    </div>
  );
}

/** Workspace load state: `ready` once the first load finished, `error` if it failed. */
export function useLiveStatus() {
  const ready = useApp((s) => s.liveReady);
  const error = useApp((s) => s.liveError);
  return { ready, error, retry: () => void retryHydrate() };
}

/**
 * Renders `fallback` (a skeleton) until the workspace has loaded, an error with Retry if it failed,
 * then `children`. Wrap the data region of a page, not its header.
 */
export function LiveGate({ fallback, children, className }: { fallback: React.ReactNode; children: React.ReactNode; className?: string }) {
  const { ready, error, retry } = useLiveStatus();
  if (ready) return <>{children}</>;
  if (error) return <LoadError message={error} onRetry={retry} className={className} />;
  return <>{fallback}</>;
}

/**
 * Skeleton `<tr>`s for inside an existing `<tbody>` (keeps the real header). When `error` is set,
 * one row with the message and Retry instead.
 */
export function SkeletonRows({ rows = 5, cols, error, onRetry }: { rows?: number; cols: number; error?: string | null; onRetry?: () => void }) {
  if (error)
    return (
      <tr>
        <td colSpan={cols} className="p-4">
          <LoadError compact message={error} onRetry={onRetry ?? (() => location.reload())} />
        </td>
      </tr>
    );
  return (
    <>
      {range(rows).map((r) => (
        <tr key={r} aria-hidden className="border-b border-border last:border-0">
          {range(cols).map((c) => (
            <td key={c} className="px-4 py-3.5">
              <Skeleton className="h-3.5" style={{ width: c === 0 ? 140 - ((r * 23) % 50) : 80 - ((r * 11 + c * 7) % 30) }} />
            </td>
          ))}
        </tr>
      ))}
      <tr className="sr-only">
        <td colSpan={cols} role="status">
          Loading…
        </td>
      </tr>
    </>
  );
}
