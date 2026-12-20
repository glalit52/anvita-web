import { Badge } from "@/components/ui/badge";
import { StatusDot } from "@/components/ui/misc";
import type { JobStatus } from "@/lib/jobs";

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const m = {
    running: { v: "success" as const, t: "success" as const, l: "Working" },
    needs_input: { v: "saffron" as const, t: "warning" as const, l: "Needs you" },
    paused: { v: "default" as const, t: "muted" as const, l: "Paused" },
    done: { v: "primary" as const, t: "primary" as const, l: "Done" },
    cancelled: { v: "default" as const, t: "muted" as const, l: "Cancelled" },
  }[status];
  return (
    <Badge variant={m.v}>
      <StatusDot tone={m.t} pulse={status === "running"} /> {m.l}
    </Badge>
  );
}

export function relTime(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
  return `${Math.round(diff / 86400)} d ago`;
}

export function deadlineLabel(days: number) {
  if (days < 0) return `${-days} d overdue`;
  if (days === 0) return "due today";
  return `${days} d left`;
}
