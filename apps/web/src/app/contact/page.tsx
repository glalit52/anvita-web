import type { Metadata } from "next";
import Link from "next/link";
import { Building2, LifeBuoy, Mail, ShieldCheck } from "lucide-react";
import { MarketingFooter, MarketingHeader, isSignedIn, section } from "@/components/marketing/site-chrome";
import { brand, legal, siteOrigin } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `Contact | ${brand.fullName}` },
  description: `Contact ${brand.publisher} about ${brand.name}: product support, sales and enterprise plans, billing, and privacy requests.`,
  alternates: siteOrigin ? { canonical: siteOrigin + "/contact" } : undefined,
};

const mail = (to: string, subject: string) => `mailto:${to}?subject=${encodeURIComponent(subject)}`;

export default async function ContactPage() {
  const signedIn = await isSignedIn();
  const cards = [
    { icon: LifeBuoy, title: "Product support", text: "Something not working, or need help setting up a Worker or connector? Include your workspace name and what you were trying to do.", email: brand.supportEmail, subject: `${brand.name} support request`, extra: signedIn ? { href: "/help", label: "Open in-app help" } : null },
    { icon: Building2, title: "Sales and Enterprise", text: "Custom plans, volume pricing, security reviews, SSO and SCIM roll-outs, or a guided evaluation for your team.", email: brand.salesEmail, subject: `${brand.name} Enterprise enquiry`, extra: { href: "/pricing", label: "See pricing" } },
    { icon: Mail, title: "Billing", text: "Invoices, GST details, refunds or payment problems. Send the invoice number or payment reference from Settings → Billing.", email: brand.supportEmail, subject: `${brand.name} billing question`, extra: { href: "/refunds", label: "Refund policy" } },
    { icon: ShieldCheck, title: "Privacy and grievances", text: "Data requests, privacy questions and grievances under India’s IT Rules and DPDP Act. We acknowledge within 24 hours.", email: legal.grievanceEmail, subject: `${brand.name} privacy request`, extra: { href: "/privacy", label: "Privacy policy" } },
  ];
  return (
    <div className="min-h-dvh bg-[#fafafc] text-slate-900">
      <MarketingHeader signedIn={signedIn} />
      <main className={section + " py-14 lg:py-20"}>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Contact us</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">We usually reply within one working day. Pick the team that fits and we&rsquo;ll route it to the right person.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {cards.map((c) => (
            <section key={c.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-[#0066ff]"><c.icon size={20} aria-hidden /></span>
              <h2 className="mt-4 text-lg font-semibold">{c.title}</h2>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{c.text}</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <a href={mail(c.email, c.subject)} className="font-semibold text-[#0066ff] hover:underline">{c.email}</a>
                {c.extra && <Link href={c.extra.href} className="text-slate-500 hover:text-slate-900">{c.extra.label} →</Link>}
              </div>
            </section>
          ))}
        </div>
        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          <h2 className="font-semibold text-slate-900">Company</h2>
          <p className="mt-2">{brand.name} is a product of {legal.entity}.{legal.address ? <> Registered office: {legal.address}.</> : null}{legal.grievanceOfficer ? <> Grievance Officer: {legal.grievanceOfficer} (<a className="text-[#0066ff] hover:underline" href={`mailto:${legal.grievanceEmail}`}>{legal.grievanceEmail}</a>).</> : null}</p>
          <p className="mt-2">Learn more about Anvita at <a className="text-[#0066ff] hover:underline" href={brand.publisherUrl}>anvita.ai</a>.</p>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
