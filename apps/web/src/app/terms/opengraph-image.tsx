import { ogContentType, ogSize, renderOgCard } from "@/lib/og";

export const alt = "Medha Terms of Service";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgCard({
  "eyebrow": "Legal",
  "title": "Terms of Service",
  "subtitle": "The terms that govern use of Medha, Anvita AI’s platform for AI workers.",
  "points": [
    "Plans & credits",
    "Acceptable use",
    "Your data stays yours"
  ]
});
}
