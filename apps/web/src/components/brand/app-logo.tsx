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
 * Brand colours that disappear on a dark tile, swapped for the lighter colour each brand
 * uses on dark backgrounds (Slack's blue, GitHub's and Notion's white, Mailchimp's yellow…).
 */
const onDark: Record<string, string> = {
  slack: "#36C5F0",
  notion: "#F1F1EF",
  github: "#F0F6FC",
  zendesk: "#E9F0F0",
  mailchimp: "#FFE01B",
  jira: "#4C9AFF",
  teams: "#7B83EB",
  outlook: "#28A8EA",
  shopify: "#95BF47",
  razorpay: "#3395FF",
  postgres: "#699ECA",
  linear: "#8D95F2",
  stripe: "#857FFF",
  web: "#4D94FF",
  sandbox: "#93C5FD",
};

/** Any other colour too dark to read on the dark tile is mixed towards white. */
function lightenForDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum >= 0.42) return hex;
  const t = lum < 0.15 ? 0.6 : 0.35;
  const mix = (c: number) => Math.round(c + (255 - c) * t).toString(16).padStart(2, "0");
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

/**
 * A connector's logo: the real brand mark on a tile. Light theme uses a white tile; dark
 * theme uses a raised dark tile with the brand's dark-background colour, so a row of logos
 * doesn't glare on a dark page. Vendors with no published mark get a brand-coloured monogram.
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
    const hex = mark?.hex ?? tool!.color;
    const vars = { "--logo": hex, "--logo-d": onDark[appId] ?? lightenForDark(hex) } as React.CSSProperties;
    return (
      <span
        title={name}
        role="img"
        aria-label={name}
        className={cn(
          tile,
          "bg-white ring-1 ring-slate-900/10",
          "dark:bg-[linear-gradient(180deg,#232c3f_0%,#181f2e_100%)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] dark:ring-white/10",
          className,
        )}
        style={{ width: size, height: size, ...vars }}
      >
        {mark ? (
          <svg viewBox="0 0 24 24" width={inner} height={inner} className="fill-[var(--logo)] dark:fill-[var(--logo-d)]" aria-hidden>
            <path d={mark.path} />
          </svg>
        ) : (
          tool && <tool.Icon aria-hidden className="text-[var(--logo)] dark:text-[var(--logo-d)]" style={{ width: inner, height: inner }} strokeWidth={2} />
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
        <AppLogo key={a} appId={a} size={size} className={cn("ring-2 ring-card dark:ring-card", i > 0 && "-ml-1.5")} />
      ))}
      {rest > 0 && (
        <span className="-ml-1.5 inline-flex items-center justify-center rounded-[28%] bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-card" style={{ width: size, height: size }}>
          +{rest}
        </span>
      )}
    </span>
  );
}
