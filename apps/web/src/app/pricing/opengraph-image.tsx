import { ogContentType, ogSize, renderOgCard } from "@/lib/og";

export const alt = "Medha pricing — start free, upgrade as you grow";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgCard({
  "eyebrow": "Pricing",
  "title": "Start free. Pay as your AI workforce grows.",
  "subtitle": "A free Starter plan with 2,000 credits a month, and Growth, Business and Enterprise plans for larger teams.",
  "points": [
    "Free Starter plan",
    "Monthly or yearly",
    "SSO & SCIM on Business"
  ]
});
}
