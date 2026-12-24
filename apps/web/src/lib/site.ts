// Configure the actual public frontend origin before building a production release.
// On Railway, fall back to the service's public domain so share links and canonicals are never relative.
const configured = process.env.MEDHA_SITE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : undefined);
export const siteOrigin = configured ? new URL(configured).origin : undefined;

export const brand = {
  name: "Medha",
  fullName: "Medha by Anvita",
  tagline: "AI workers for enterprise workflows",
  description:
    "Build AI workers for employee and customer operations. Connect business apps, review sensitive actions and trace workflow runs in Medha by Anvita.",
  publisher: "Anvita AI",
  publisherUrl: "https://anvita.ai/",
  themeColor: "#0066FF",
  backgroundColor: "#0A0D14",
  /** Generated at build time by app/opengraph-image.tsx (1200×630 PNG). */
  socialImage: "/opengraph-image",
  /** Where the in-app "Contact support" form sends people; override with NEXT_PUBLIC_SUPPORT_EMAIL. */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@anvita.ai",
  /** Enterprise / custom plan enquiries. */
  salesEmail: process.env.NEXT_PUBLIC_SALES_EMAIL || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@anvita.ai",
};

/**
 * Who operates the service, for the Terms, Privacy and Refund pages. Set the registered details with
 * env vars before going live; until then the pages name the brand and show no postal address.
 */
export const legal = {
  /** Registered company name, e.g. "Anvita AI Private Limited". */
  entity: process.env.LEGAL_ENTITY_NAME || brand.publisher,
  /** Registered office address (one line). */
  address: process.env.LEGAL_ADDRESS || "",
  /** Grievance Officer under India's IT Rules 2021 and DPDP Act 2023. */
  grievanceOfficer: process.env.LEGAL_GRIEVANCE_OFFICER || "",
  grievanceEmail: process.env.LEGAL_GRIEVANCE_EMAIL || brand.supportEmail,
  /** City whose courts hear disputes, e.g. "Bengaluru, Karnataka"; blank = "courts in India". */
  jurisdiction: process.env.LEGAL_JURISDICTION || "",
  /** Shown as "Last updated" on the legal pages. */
  updated: "24 December 2026",
};

/**
 * Metadata for a public, indexable marketing page: title, description, canonical URL, Open Graph and
 * Twitter card. The share image comes from the page's own opengraph-image.tsx (or the site default).
 * The root layout is noindex, so every public page must use this to be found by search engines.
 */
export function publicPageMetadata({ path, title, description, keywords }: { path: string; title: string; description: string; keywords?: string[] }) {
  const url = siteOrigin ? siteOrigin + (path === "/" ? "" : path) : undefined;
  return {
    title: { absolute: title },
    description,
    ...(keywords ? { keywords } : {}),
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" as const, "max-snippet": -1, "max-video-preview": -1 } },
    alternates: url ? { canonical: url } : undefined,
    openGraph: { title, description, url, type: "website" as const, siteName: brand.fullName, locale: "en_IN" },
    twitter: { card: "summary_large_image" as const, title, description },
  };
}

/** schema.org FAQPage for a list of [question, answer] pairs; lets search results show them as rich results. */
export function faqJsonLd(pairs: readonly (readonly [string, string])[]) {
  return { "@type": "FAQPage", mainEntity: pairs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
}

/** Serialise JSON-LD safely for a <script type="application/ld+json"> tag. */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
