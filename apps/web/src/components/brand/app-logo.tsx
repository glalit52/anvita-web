import { Globe, TerminalSquare } from "lucide-react";
import { appById } from "@/lib/apps";
import { brandIcons } from "@/lib/brand-icons";
import { LogoMark } from "./logo";
import { cn } from "@/lib/utils";

/** Built-in tools that are not third-party brands. */
const builtIn: Record<string, { Icon: typeof Globe; color: string }> = {
  web: { Icon: Globe, color: "#0066FF" },
  sandbox: { Icon: TerminalSquare, color: "#0B1F4B" },
};

/**
 * A connector's logo: the real brand mark on a white tile (same treatment in light and dark
 * themes, like most integration directories), or a brand-coloured monogram when the
 * vendor has no published mark.
 */
export function AppLogo({ appId, size = 24, className }: { appId: string; size?: number; className?: string }) {
  if (appId === "anvita" || appId === "medha") return <LogoMark size={size} className={className} />;
  const app = appById[appId];
  const name = app?.name ?? appId;
  const mark = brandIcons[appId];
  const tool = builtIn[appId];
  const tile = "inline-flex shrink-0 items-center justify-center rounded-[28%] leading-none";

  if (mark || tool) {
    const inner = Math.round(size * (size <= 20 ? 0.66 : 0.58));
    return (
      <span
        title={name}
        role="img"
        aria-label={name}
        className={cn(tile, "bg-white ring-1 ring-slate-900/10 dark:ring-white/15", className)}
        style={{ width: size, height: size }}
      >
        {mark ? (
          <svg viewBox="0 0 24 24" width={inner} height={inner} fill={mark.hex} aria-hidden>
            <path d={mark.path} />
          </svg>
        ) : (
          tool && <tool.Icon aria-hidden style={{ width: inner, height: inner, color: tool.color }} strokeWidth={2} />
        )}
      </span>
    );
  }

  const color = app?.color ?? "#64748B";
  const glyph = app?.glyph ?? appId.slice(0, 1).toUpperCase();
  const light = ["#FFE01B", "#FBBC04", "#25D366", "#25C16F"].includes(color);
  return (
    <span
      title={name}
      role="img"
      aria-label={name}
      className={cn(tile, "font-bold ring-1 ring-black/5", className)}
      style={{ width: size, height: size, background: color, color: light ? "#111" : "#fff", fontSize: glyph.length > 1 ? size * 0.36 : size * 0.5 }}
    >
      {glyph}
    </span>
  );
}

export function AppStack({ apps, size = 20, max = 4 }: { apps: string[]; size?: number; max?: number }) {
  const shown = apps.slice(0, max);
  const rest = apps.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((a, i) => (
        <AppLogo key={a} appId={a} size={size} className={cn("ring-2 ring-card", i > 0 && "-ml-1.5")} />
      ))}
      {rest > 0 && (
        <span className="-ml-1.5 inline-flex items-center justify-center rounded-[28%] bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-card" style={{ width: size, height: size }}>
          +{rest}
        </span>
      )}
    </span>
  );
}
