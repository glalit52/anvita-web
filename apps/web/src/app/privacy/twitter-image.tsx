import { ogContentType, ogSize, renderOgCard } from "@/lib/og";

export const alt = "Medha Privacy Policy";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgCard({
  "eyebrow": "Legal",
  "title": "Privacy Policy",
  "subtitle": "What personal data Medha collects, how it’s used and shared, and the rights you have.",
  "points": [
    "DPDP Act 2023",
    "Data processors listed",
    "Grievance Officer"
  ]
});
}
