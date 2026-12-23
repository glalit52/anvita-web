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
};
