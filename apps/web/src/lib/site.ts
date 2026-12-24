// Configure the actual public frontend origin before building a production release.
const configured = process.env.MEDHA_SITE_URL;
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
  socialImage: "/medha-social.png",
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
