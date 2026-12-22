import Link from "next/link";
import { ArrowRight, ArrowUpRight, Cable, GitPullRequest, ListChecks } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { WorkflowStarter } from "./workflow-starter";
import { WorkloadPlanner } from "./workload-planner";

import type { Metadata } from "next";
import { appById } from "@/lib/apps";
import { AppLogo } from "@/components/brand/app-logo";
import { brand, siteOrigin } from "@/lib/site";

const title = `${brand.fullName} | ${brand.tagline[0].toUpperCase()}${brand.tagline.slice(1)}`;
const description = brand.description;
const shareImage = siteOrigin ? siteOrigin + brand.socialImage : undefined;
export const metadata: Metadata = {
  title: { absolute: title }, description, robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  alternates: siteOrigin ? { canonical: siteOrigin } : undefined,
  openGraph: { title, description, type: "website", siteName: brand.fullName, locale: "en_IN", url: siteOrigin, images: shareImage ? [{ url: shareImage, width: 1200, height: 630, alt: `${brand.name} — ${brand.tagline}` }] : undefined },
  twitter: { card: shareImage ? "summary_large_image" : "summary", title, description, images: shareImage ? [shareImage] : undefined },
};
const publisher = { "@type": "Organization", "@id": brand.publisherUrl + "#organization", name: brand.publisher, url: brand.publisherUrl };
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    publisher,
    {
      "@type": "SoftwareApplication", name: brand.name, alternateName: brand.fullName,
      applicationCategory: "BusinessApplication", operatingSystem: "Web", description, url: siteOrigin,
      image: shareImage, logo: siteOrigin && siteOrigin + "/icon-512.png",
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR", description: "Starter plan with trial credits" },
      publisher: { "@id": publisher["@id"] },
    },
    ...(siteOrigin ? [{ "@type": "WebSite", name: brand.fullName, url: siteOrigin, publisher: { "@id": publisher["@id"] } }] : []),
  ],
};
const connectors = ["slack", "notion", "github", "hubspot", "zendesk", "shopify"];

const signup = "/login?mode=signup";
const controls = [
  { icon: Cable, title: "Connect your tools", text: "See which templates fit your connected apps and which accounts still need setup." },
  { icon: GitPullRequest, title: "Keep decisions with people", text: "Add an approval step before a worker takes an action that needs human judgment." },
  { icon: ListChecks, title: "Inspect each run", text: "Open the run history to review individual steps and investigate a failed workflow." },
];
const questions = [
  ["How do I start with an existing process?", "Choose a template, connect the accounts it requires, and run a test from your workspace. Review the steps before enabling a trigger."],
  ["What does the workload planner measure?", "It multiplies monthly task volume by the eligible share and minutes saved per eligible task, then converts the result to hours. Include review time when estimating minutes saved."],
  ["Where can I learn about the wider Anvita platform?", "Visit Anvita’s company site for Kriti and the enterprise control plane."],
];
const section = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const cta = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#5343b9] px-5 py-3 font-medium text-white hover:bg-[#413393]";

export default function Landing() {
  return (
    <div className="bg-[#fafaf7] text-[#171937]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <header className={section + " flex min-h-16 items-center gap-6 py-3"}>
        <Link href="/" aria-label="Medha home"><Logo /></Link>
        <nav aria-label="Product navigation" className="hidden gap-6 text-sm md:flex"><a href="#workflows">Workflows</a><a href="#connectors">Connectors</a><a href="#controls">Controls</a><a href="#faq">FAQ</a></nav>
        <div className="ml-auto flex items-center gap-3 text-sm"><Link href="/login">Sign in</Link><Link href={signup} className={cta}>Get started</Link></div>
      </header>
      <main>
        <div className="bg-[#202341] text-white">
          <div className={section + " grid items-center gap-10 py-14 lg:grid-cols-[1.18fr_1fr] lg:gap-16 lg:py-20"}>
            <div><p className="mb-6 text-sm font-medium tracking-wide text-[#c5bdfa]">Medha by Anvita</p>
              <h1 className="max-w-2xl text-5xl font-semibold leading-[1.03] tracking-[-0.055em] sm:text-6xl lg:text-7xl">AI workers for the work between your apps.</h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#dedfed]">Build a worker for the tasks your team handles every week. Connect its apps, decide where people approve actions, and follow each run from request to result.</p>
              <div className="mt-8 flex flex-wrap items-center gap-5"><Link href={signup} className="inline-flex items-center gap-2 rounded-lg bg-[#d6cffc] px-5 py-3 font-semibold text-[#252044] hover:bg-white">Create a workspace <ArrowRight size={17} /></Link><a href="#workflows" className="underline underline-offset-4">Explore workflows</a></div>
            </div>
            <WorkflowStarter />
          </div>
        </div>
        <section id="workflows" className={section + " py-16"}>
          <h2 className="text-4xl font-semibold tracking-tight">Where workers fit</h2>
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <article className="rounded-2xl bg-[#ece9f8] p-7"><p className="text-sm font-semibold text-[#5c48a7]">Employee operations</p><h3 className="mt-5 text-2xl font-semibold">Handle internal requests</h3><p className="mt-3 leading-relaxed">For an access request, a worker can collect the details, route them to a reviewer and record the decision. Start with a single IT or HR queue.</p></article>
            <article className="rounded-2xl bg-[#f2ebdf] p-7"><p className="text-sm font-semibold text-[#775429]">Customer operations</p><h3 className="mt-5 text-2xl font-semibold">Coordinate customer follow-up</h3><p className="mt-3 leading-relaxed">Design a workflow that gathers account context, drafts a response and asks the account owner to review it before sending.</p></article>
          </div>
        </section>
        <section id="connectors" className="mb-16 border-y border-[#dcd9e6] bg-[#f1eff7]">
          <div className={section + " py-14"}>
            <h2 className="text-3xl font-semibold tracking-tight">Connect the apps behind each workflow</h2>
            <p className="mt-3 max-w-2xl text-[#535569]">Choose an app to see its workspace setup options. For internal services, import an OpenAPI specification or register an MCP server in Integrations.</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {connectors.map(id => {
                const app = appById[id];
                return <Link key={id} href={"/integrations?connector=" + id} className="flex items-center gap-4 rounded-xl border border-[#dcd9e6] bg-white p-4 hover:border-[#6553a9]">
                  <AppLogo appId={id} size={38} /><span className="min-w-0 flex-1"><strong className="block">{app.name}</strong><span className="text-sm text-[#535569]">{app.description}</span></span><ArrowRight size={16} aria-hidden />
                </Link>;
              })}
            </div>
          </div>
        </section>
        <section id="controls" className={section + " pb-16"}><h2 className="text-3xl font-semibold tracking-tight">From setup to oversight</h2>
          <div className="mt-8 grid gap-7 md:grid-cols-3">{controls.map(({icon: Icon, title, text}) => <article key={title} className="border-t border-[#c8c7d2] pt-5"><Icon aria-hidden size={24} className="text-[#5846ac]" /><h3 className="mt-4 text-xl font-semibold">{title}</h3><p className="mt-2 leading-relaxed text-[#535569]">{text}</p></article>)}</div>
        </section>
        <div className={section + " mb-16 grid items-center gap-8 rounded-3xl bg-[#e9e5f3] py-10 lg:grid-cols-2"}>
          <div className="max-w-lg sm:px-4"><h2 className="text-4xl font-semibold tracking-tight">Which workflow is worth automating first?</h2>
          <p className="mt-4 leading-relaxed text-[#535569]">Use your team’s monthly volume and handling time to estimate the opportunity. Try a second process and compare the hours before you build.</p></div>
          <WorkloadPlanner />
        </div>
        <section id="faq" className={section + " grid gap-6 border-t border-[#d7d6de] py-14 md:grid-cols-[1fr_2fr]"}><h2 className="text-3xl font-semibold tracking-tight">Getting started</h2>
          <div>{questions.map(([q,a]) => <details key={q} className="border-b border-[#d7d6de] py-4 first:pt-0"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-3 leading-relaxed text-[#535569]">{a}</p></details>)}</div>
        </section>
      </main>
      <footer className="bg-[#202341] text-white"><div className={section + " flex flex-wrap items-center justify-between gap-4 py-7"}><span className="font-semibold">Medha by Anvita</span><a href="https://anvita.ai/" className="inline-flex items-center gap-1">Visit Anvita <ArrowUpRight size={16} /></a></div></footer>
    </div>
  );
}
