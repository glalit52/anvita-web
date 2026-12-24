import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { headers } from "next/headers";
import { ImageResponse } from "next/og";
import { brand, siteOrigin } from "@/lib/site";

/** Share-card geometry used by every opengraph-image / twitter-image route. */
export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

export interface OgCard {
  /** Small label above the title, e.g. "Pricing". */
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Up to three short points along the bottom. */
  points?: string[];
}

// Poppins, the brand's heading face, ships with the app (assets/og, SIL Open Font License).
// Read once per build worker.
const fonts = Promise.all(
  (["Medium", "SemiBold", "Bold"] as const).map(async (w, i) => ({
    name: "Poppins",
    data: await readFile(join(process.cwd(), `assets/og/Poppins-${w}.ttf`)),
    weight: ([500, 600, 700] as const)[i],
    style: "normal" as const,
  })),
);

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <defs>
        <linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3d9bff" />
          <stop offset="0.55" stopColor="#0066ff" />
          <stop offset="1" stopColor="#0b3fb8" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#mg)" />
      <path d="M12.5 35V16.5L24 28" fill="none" stroke="#ffffff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 28l11.5-11.5V35" fill="none" stroke="#d6e8ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="12.5" r="3.1" fill="#7dd3fc" />
    </svg>
  );
}

/** The branded 1200×630 card: dark Anvita navy, blue glow, logo, title, subtitle and key points. */
/**
 * The domain printed on the card: the one the image was actually requested from (so a new custom
 * domain shows up without a code change or even a rebuild), else MEDHA_SITE_URL, else anvita.ai.
 */
async function siteHost() {
  const h = await headers();
  const raw = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const host = raw.replace(/:\d+$/, "");
  const internal = !host || host === "localhost" || /^(\d+\.){3}\d+$/.test(host) || host.endsWith(".internal") || host.endsWith(".local");
  if (!internal && /^[a-z0-9.-]+$/.test(host)) return host;
  return siteOrigin ? new URL(siteOrigin).host : "anvita.ai";
}

export async function renderOgCard({ eyebrow, title, subtitle, points = [] }: OgCard) {
  const host = await siteHost();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          fontFamily: "Poppins",
          color: "#ffffff",
          backgroundColor: "#0A0D14",
          backgroundImage:
            "radial-gradient(circle at 88% -10%, rgba(0,102,255,0.55) 0%, rgba(0,102,255,0) 52%), radial-gradient(circle at -5% 110%, rgba(91,192,248,0.22) 0%, rgba(91,192,248,0) 45%), linear-gradient(180deg, #0A0D14 0%, #0C1220 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Mark size={64} />
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: -0.5 }}>{brand.name}</span>
              <span style={{ fontSize: 24, fontWeight: 500, color: "#8B95A9" }}>by Anvita</span>
            </div>
          </div>
          <span style={{ fontSize: 22, fontWeight: 500, color: "#8B95A9" }}>{host}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 20, maxWidth: 1020 }}>
          <div
            style={{ display: "flex", padding: "8px 18px", borderRadius: 999, border: "1px solid rgba(125,211,252,0.35)", backgroundColor: "rgba(0,102,255,0.16)", color: "#BFDBFE", fontSize: 21, fontWeight: 600 }}
          >
            {eyebrow}
          </div>
          <div style={{ display: "flex", fontSize: title.length > 48 ? 58 : 66, fontWeight: 700, lineHeight: 1.12, letterSpacing: -1.5 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 500, lineHeight: 1.45, color: "#A7B0C2" }}>{subtitle}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 14 }}>
            {points.slice(0, 3).map((p) => (
              <div
                key={p}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", borderRadius: 14, backgroundColor: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", fontSize: 21, fontWeight: 500, color: "#E2E8F0" }}
              >
                <div style={{ display: "flex", width: 9, height: 9, borderRadius: 99, backgroundColor: "#38BDF8" }} />
                {p}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: await fonts,
      // Rendered per request (it reads the host), so let browsers and CDNs keep it for a while.
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
