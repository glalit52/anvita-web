import { ogContentType, ogSize, renderOgCard } from "@/lib/og";

export const alt = "Contact Anvita AI about Medha";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgCard({
  "eyebrow": "Contact",
  "title": "Talk to the Medha team",
  "subtitle": "Product support, sales and enterprise plans, billing questions and privacy requests.",
  "points": [
    "Support",
    "Sales",
    "Privacy"
  ]
});
}
