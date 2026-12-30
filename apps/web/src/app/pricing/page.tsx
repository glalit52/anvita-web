import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MarketingFooter, MarketingHeader, cta, isSignedIn, section, signupHref } from "@/components/marketing/site-chrome";
import { brand, faqJsonLd, jsonLd, siteOrigin, publicPageMetadata } from "@/lib/site";
import { PricingPlans, type PublicPlan } from "./plans";

const title = `Pricing | ${brand.fullName}`;
const description = "Start free with 2,000 credits a month. Upgrade for more credits, members, AI Workers and governance controls such as SSO, SCIM and audit export.";
export const metadata: Metadata = publicPageMetadata({ path: "/pricing", title: title, description: description, keywords: ["Medha pricing", "AI workers pricing", "AI agent platform pricing India", "workflow automation pricing"] });

/** Used when the API can't be reached (for example during a build); keep in step with the API's plan list. */
const FALLBACK: { plans: PublicPlan[]; topupPricePer1000: number } = {
  topupPricePer1000: 100,
  plans: [
    { id: "starter", name: "Starter", description: "Try Medha with a small team", price: 0, yearlyPrice: 0, credits: 2_000, limits: { members: 3, workers: 3, connections: 5 }, featureLabels: [] },
    { id: "growth", name: "Growth", description: "For teams automating their first workflows", price: 4_999, yearlyPrice: 49_990, credits: 50_000, limits: { members: 15, workers: 25, connections: 25 }, featureLabels: ["Custom APIs (OpenAPI import)", "MCP servers", "PII redaction", "Data retention controls"] },
    { id: "business", name: "Business", description: "Company-wide AI Workers with SSO and governance", price: 19_999, yearlyPrice: 199_990, credits: 250_000, limits: { members: 100, workers: null, connections: null }, featureLabels: ["Custom APIs (OpenAPI import)", "MCP servers", "PII redaction", "Data retention controls", "SAML single sign-on", "SCIM provisioning", "IP allowlist", "Audit log export"] },
    { id: "enterprise", name: "Enterprise", description: "Unlimited scale, dedicated support and custom terms", price: null, yearlyPrice: null, credits: 1_000_000, limits: { members: null, workers: null, connections: null }, featureLabels: ["Custom APIs (OpenAPI import)", "MCP servers", "PII redaction", "Data retention controls", "SAML single sign-on", "SCIM provisioning", "IP allowlist", "Audit log export", "Dedicated support"] },
  ],
};

async function loadPlans() {
  const api = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
  if (!api) return FALLBACK;
  try {
    const res = await fetch(`${api}/v1/public/plans`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return FALLBACK;
    const body = (await res.json()) as { plans?: PublicPlan[]; topupPricePer1000?: number };
    return body.plans?.length ? { plans: body.plans, topupPricePer1000: body.topupPricePer1000 ?? FALLBACK.topupPricePer1000 } : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

const faqs = [
  ["What is a credit?", "Credits measure the AI work Medha does for you: each chat reply, Worker step and tool call uses credits based on how much the AI model reads and writes. Simple requests use a few credits; long documents and multi-step Workers use more. Your workspace shows usage per run in Analytics and Settings → Billing."],
  ["What happens if we run out of credits?", "New AI work pauses until the next monthly grant or until an admin buys extra credits. Admins can also set a monthly credit cap and a per-run cap in Settings → Billing, and are warned as the monthly cap gets close."],
  ["Can we change or cancel our plan?", "Yes. An upgrade takes effect as soon as its payment completes. Cancelling keeps your plan until the end of the period you have paid for, after which the workspace moves to the free Starter plan; your data stays."],
  ["Which payment methods do you accept?", "UPI, cards, netbanking and wallets through Razorpay, and cards through Stripe. Prices are in Indian rupees and exclude GST, which is added at checkout. A GST invoice is available in Settings → Billing."],
  ["Do unused credits carry over?", "A plan's credits are for its billing period: what's left when the period ends doesn't carry over, and the new period's credits arrive. Credits you buy as a top-up never expire, and plan credits are always used first."],
  ["Do you offer a trial of paid features?", "Every new workspace starts with a 14-day Business trial and 5,000 credits, no card needed. When it ends, the workspace moves to the free Starter plan (2,000 credits a month) unless you choose a plan; unused trial credits don't carry over. For a guided evaluation of Enterprise features, contact sales."],
] as const;

export default async function PricingPage() {
  const [signedIn, { plans, topupPricePer1000 }] = await Promise.all([isSignedIn(), loadPlans()]);
  return (
    <div className="min-h-dvh bg-[#fafafc] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Product",
              name: brand.fullName,
              description,
              brand: { "@type": "Brand", name: brand.name },
              image: siteOrigin && siteOrigin + "/pricing/opengraph-image",
              offers: plans
                .filter((p) => p.price !== null)
                .map((p) => ({ "@type": "Offer", name: `${p.name} plan`, description: p.description, price: String(p.price), priceCurrency: "INR", url: siteOrigin && siteOrigin + "/pricing", availability: "https://schema.org/InStock", priceSpecification: { "@type": "UnitPriceSpecification", price: String(p.price), priceCurrency: "INR", unitText: "MONTH", valueAddedTaxIncluded: false } })),
            },
            faqJsonLd(faqs),
          ],
        })}
      />
      <MarketingHeader signedIn={signedIn} active="/pricing" />
      <main>
        <section className={section + " pb-6 pt-14 text-center lg:pt-20"}>
          <p className="text-sm font-semibold uppercase tracking-wider text-[#0066ff]">Pricing</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">Start free. Pay as your AI workforce grows.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">Every plan includes chat, AI Workers, approvals, run history and all connectors. Higher plans add credits, seats and the governance larger teams need.</p>
        </section>

        <section className={section + " pb-16"}>
          <PricingPlans plans={plans} signedIn={signedIn} salesEmail={brand.salesEmail} />
          <p className="mt-6 text-center text-sm text-slate-500">
            Need more credits? Top up any time from ₹{topupPricePer1000.toLocaleString("en-IN")} per 1,000 credits, with volume discounts. Bought credits never expire. Prices exclude GST.
          </p>
        </section>

        <section className={section + " grid gap-6 border-t border-slate-200 py-16 md:grid-cols-[1fr_2fr]"}>
          <h2 className="text-3xl font-semibold tracking-tight">Pricing questions</h2>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q} className="group border-b border-slate-200 py-4 first:pt-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-xl leading-none text-slate-400 transition group-open:rotate-45">+</span></summary>
                <p className="mt-3 leading-relaxed text-slate-600">{a}</p>
              </details>
            ))}
            <p className="mt-6 text-sm text-slate-500">
              See also our <Link href="/refunds" className="font-medium text-[#0066ff] hover:underline">cancellation and refund policy</Link> and <Link href="/terms" className="font-medium text-[#0066ff] hover:underline">terms of service</Link>.
            </p>
          </div>
        </section>

        <section className={section + " pb-20"}>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] bg-[#0b1f4b] px-6 py-10 text-white sm:flex-row sm:items-center sm:px-10">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{signedIn ? "Manage your plan" : "Put your first worker to work this week"}</h2>
              <p className="mt-2 text-blue-100">{signedIn ? "Change plans, buy credits and download invoices in Settings → Billing." : "No card needed for the Starter plan."}</p>
            </div>
            <Link href={signedIn ? "/settings/billing" : signupHref} className={cta + " shrink-0"}>{signedIn ? "Open billing" : "Create a workspace"} <ArrowRight size={17} aria-hidden /></Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
