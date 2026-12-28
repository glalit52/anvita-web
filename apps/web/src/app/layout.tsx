import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { Providers } from "@/components/providers";
import { brand, siteOrigin } from "@/lib/site";
import { SUPPORT_LINK_CAPTURE } from "@/lib/support-link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Search Console "HTML tag" ownership codes (comma separated), e.g. for Google's OAuth brand
// verification. Read at build time: set GOOGLE_SITE_VERIFICATION on the web service, then redeploy.
const googleVerification = (process.env.GOOGLE_SITE_VERIFICATION ?? "")
  .split(",")
  .map((t) => t.trim())
  .filter(Boolean);

const poppins = Poppins({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-poppins", display: "swap" });

export const metadata: Metadata = {
  metadataBase: siteOrigin ? new URL(siteOrigin) : undefined,
  applicationName: brand.name,
  title: { default: brand.fullName, template: `%s · ${brand.name}` },
  description: brand.description,
  keywords: ["Medha", "Anvita", "AI workers", "AI agents", "enterprise workflow automation", "employee operations", "customer operations", "approvals", "AI coworker"],
  authors: [{ name: brand.publisher, url: brand.publisherUrl }],
  creator: brand.publisher,
  publisher: brand.publisher,
  category: "business",
  icons: {
    icon: [{ url: "/medha.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { title: brand.name, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false, email: false, address: false },
  robots: { index: false, follow: false },
  ...(googleVerification.length ? { verification: { google: googleVerification } } : {}),
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafc" },
    { media: "(prefers-color-scheme: dark)", color: brand.backgroundColor },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${poppins.variable} ${GeistMono.variable}`}>
      <body>
        {/* Runs first: takes an Anvita console support link out of the URL hash before any other script sees it. */}
        <script dangerouslySetInnerHTML={{ __html: SUPPORT_LINK_CAPTURE }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
