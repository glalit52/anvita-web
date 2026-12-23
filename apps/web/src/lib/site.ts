// Configure the actual public frontend origin before building a production release.
// MEDHA_SITE_URL is the variable's name from before the Medha rename.
const configured = process.env.MEDHA_SITE_URL || process.env.MEDHA_SITE_URL;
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
};
