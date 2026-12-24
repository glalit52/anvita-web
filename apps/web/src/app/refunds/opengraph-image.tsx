import { ogContentType, ogSize, renderOgCard } from "@/lib/og";

export const alt = "Medha Cancellation & Refund Policy";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgCard({
  "eyebrow": "Billing",
  "title": "Cancellation & Refund Policy",
  "subtitle": "How to cancel a Medha subscription, when refunds apply and how long they take.",
  "points": [
    "Cancel any time",
    "Duplicate charges refunded",
    "Clear timelines"
  ]
});
}
