import { ogContentType, ogSize, renderOgCard } from "@/lib/og";

export const alt = "Medha by Anvita — AI workers for enterprise workflows";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgCard({
  "eyebrow": "AI workers for enterprise workflows",
  "title": "Build AI workers for employee and customer operations",
  "subtitle": "Connect your business apps, keep people in the loop on sensitive actions and trace every run.",
  "points": [
    "Connect your apps",
    "Approvals built in",
    "Full run history"
  ]
});
}
