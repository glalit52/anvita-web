import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

/** Public pages only; app pages need sign-in and are not indexed. */
const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/refunds", priority: 0.3, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return siteOrigin ? pages.map((p) => ({ url: siteOrigin + (p.path === "/" ? "/" : p.path), priority: p.priority, changeFrequency: p.changeFrequency })) : [];
}
