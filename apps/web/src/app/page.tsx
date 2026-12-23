import Link from "next/link";
import { ArrowRight, ArrowUpRight, Cable, GitPullRequest, LayoutDashboard, ListChecks } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { WorkflowStarter } from "./workflow-starter";
import { WorkloadPlanner } from "./workload-planner";

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SESSION_HINT_COOKIE } from "@/lib/session-hint";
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
const cta = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066ff] px-5 py-3 font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-[#0052cc]";
const marquee = ["gmail", "slack", "gdrive", "hubspot", "zendesk", "shopify", "notion", "jira", "github", "razorpay", "stripe", "salesforce", "teams", "whatsapp", "gcal", "okta"];

export default async function Landing() {
  // Read on the server so signed-in visitors get the right buttons on first paint (no flash).
  const signedIn = (await cookies()).get(SESSION_HINT_COOKIE)?.value === "1";
  return (
    <div className="min-h-dvh bg-[#fafafc] text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#fafafc]/80 backdrop-blur-md">
        <div className={section + " flex h-16 items-center gap-8"}>
          <Link href="/" aria-label="Medha home"><Logo /></Link>
          <nav aria-label="Product navigation" className="hidden gap-7 text-sm font-medium text-slate-600 md:flex">
            <a className="hover:text-slate-900" href="#workflows">Workflows</a><a className="hover:text-slate-900" href="#connectors">Connectors</a><a className="hover:text-slate-900" href="#controls">Controls</a><a className="hover:text-slate-900" href="#faq">FAQ</a>
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            {signedIn ? (
              <Link href="/home" className={cta + " px-4 py-2"}><LayoutDashboard size={16} aria-hidden /> Open dashboard</Link>
            ) : (
              <><Link href="/login" className="rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">Sign in</Link><Link href={signup} className={cta + " px-4 py-2"}>Get started</Link></>
            )}
          </div>
        </div>
      </header>
      <main>
        <div className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_0%,rgba(0,102,255,0.14),transparent_70%),radial-gradient(40%_40%_at_0%_30%,rgba(91,192,248,0.12),transparent_70%)]" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.04)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
          <div className={section + " relative grid items-center gap-12 py-14 lg:grid-cols-[1.12fr_1fr] lg:gap-14 lg:py-24"}>
            <div>
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold tracking-wide text-[#064899]"><span className="size-1.5 rounded-full bg-[#0066ff]" />Agent Medha · by Anvita AI</p>
              <h1 className="max-w-2xl text-[2.75rem] font-semibold leading-[1.05] tracking-[-0.04em] text-[#0b0f19] sm:text-6xl lg:text-[4.25rem]">AI workers for the work <span className="bg-gradient-to-r from-[#0066ff] to-[#1e40af] bg-clip-text text-transparent">between your apps.</span></h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">Build a worker for the tasks your team handles every week. Connect its apps, decide where people approve actions, and follow each run from request to result.</p>
              <div className="mt-8 flex flex-wrap items-center gap-3"><Link href={signedIn ? "/home" : signup} className={cta}>{signedIn ? "Go to your workspace" : "Create a workspace"} <ArrowRight size={17} /></Link><a href="#workflows" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-medium text-slate-800 shadow-sm hover:border-slate-300">Explore workflows</a></div>
              <div className="mt-10 flex items-center gap-3 text-sm text-slate-500"><span className="flex -space-x-1.5">{marquee.slice(0, 6).map((id) => <AppLogo key={id} appId={id} size={28} className="shadow-sm ring-2 ring-[#fafafc]" />)}</span>Works with the tools your team already uses</div>
            </div>
            <WorkflowStarter />
          </div>
        </div>
        <section id="workflows" className={section + " scroll-mt-20 py-16 lg:py-20"}>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#0066ff]">Use cases</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Where workers fit</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <article className="rounded-[22px] border border-slate-200/80 bg-white p-7 shadow-sm"><p className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#064899]">Employee operations</p><h3 className="mt-5 text-2xl font-semibold tracking-tight">Handle internal requests</h3><p className="mt-3 leading-relaxed text-slate-600">For an access request, a worker can collect the details, route them to a reviewer and record the decision. Start with a single IT or HR queue.</p></article>
            <article className="rounded-[22px] border border-slate-200/80 bg-white p-7 shadow-sm"><p className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Customer operations</p><h3 className="mt-5 text-2xl font-semibold tracking-tight">Coordinate customer follow-up</h3><p className="mt-3 leading-relaxed text-slate-600">Design a workflow that gathers account context, drafts a response and asks the account owner to review it before sending.</p></article>
          </div>
        </section>
        <section id="connectors" className="scroll-mt-20 border-y border-slate-200/80 bg-white">
          <div className={section + " py-16"}>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#0066ff]">Connectors</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">Connect the apps behind each workflow</h2>
            <p className="mt-3 max-w-2xl text-slate-600">Choose an app to see its workspace setup options. For internal services, import an OpenAPI specification or register an MCP server in Integrations.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {connectors.map(id => {
                const app = appById[id];
                return <Link key={id} href={"/integrations?connector=" + id} className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-[#fafafc] p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-white hover:shadow-md">
                  <AppLogo appId={id} size={40} /><span className="min-w-0 flex-1"><strong className="block font-semibold">{app.name}</strong><span className="text-sm text-slate-500">{app.description}</span></span><ArrowRight size={16} aria-hidden className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0066ff]" />
                </Link>;
              })}
            </div>
            <div className="mt-8 flex flex-wrap gap-2.5" aria-label="More connectors">{marquee.map((id) => <span key={id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-xs font-medium text-slate-600"><AppLogo appId={id} size={20} />{appById[id]?.name}</span>)}</div>
          </div>
        </section>
        <section id="controls" className={section + " scroll-mt-20 py-16 lg:py-20"}>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#0066ff]">Governance</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">From setup to oversight</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">{controls.map(({icon: Icon, title, text}) => <article key={title} className="rounded-[22px] border border-slate-200/80 bg-white p-6 shadow-sm"><span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-[#0066ff]"><Icon aria-hidden size={20} /></span><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 leading-relaxed text-slate-600">{text}</p></article>)}</div>
        </section>
        <div className={section + " mb-16"}>
          <div className="grid items-center gap-8 rounded-[28px] bg-[#0a0d14] p-6 text-white sm:p-10 lg:grid-cols-2">
            <div className="max-w-lg"><p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#5bc0f8]">Workload planner</p><h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Which workflow is worth automating first?</h2>
            <p className="mt-4 leading-relaxed text-slate-400">Use your team’s monthly volume and handling time to estimate the opportunity. Try a second process and compare the hours before you build.</p></div>
            <WorkloadPlanner />
          </div>
        </div>
        <section id="faq" className={section + " grid scroll-mt-20 gap-6 border-t border-slate-200 py-16 md:grid-cols-[1fr_2fr]"}><h2 className="text-3xl font-semibold tracking-tight">Getting started</h2>
          <div>{questions.map(([q,a]) => <details key={q} className="group border-b border-slate-200 py-4 first:pt-0"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-xl leading-none text-slate-400 transition group-open:rotate-45">+</span></summary><p className="mt-3 leading-relaxed text-slate-600">{a}</p></details>)}</div>
        </section>
        <section className={section + " pb-20"}>
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0066ff] to-[#1e40af] px-6 py-12 text-center text-white sm:px-12">
            <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-white/10 blur-2xl" />
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{signedIn ? "Pick up where you left off" : "Put your first worker to work this week"}</h2>
            <p className="mx-auto mt-3 max-w-xl text-blue-100">{signedIn ? "Your workers, approvals and connected apps are waiting in your workspace." : "Start on the free plan with trial credits. Connect one app, pick a template and run it with an approval step."}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {signedIn ? (
                <><Link href="/home" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-[#0b1f4b] hover:bg-blue-50">Open dashboard <ArrowRight size={17} /></Link><Link href="/workers/new" className="inline-flex items-center rounded-xl border border-white/30 px-5 py-3 font-medium hover:bg-white/10">Build a worker</Link></>
              ) : (
                <><Link href={signup} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-[#0b1f4b] hover:bg-blue-50">Create a workspace <ArrowRight size={17} /></Link><Link href="/login" className="inline-flex items-center rounded-xl border border-white/30 px-5 py-3 font-medium hover:bg-white/10">Sign in</Link></>
              )}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200 bg-white"><div className={section + " flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-slate-600"}><span className="flex items-center gap-3"><Logo /><span className="text-slate-400">·</span>by Anvita AI</span><a href="https://anvita.ai/" className="inline-flex items-center gap-1 font-medium hover:text-[#0066ff]">Visit Anvita <ArrowUpRight size={16} /></a></div></footer>
    </div>
  );
}
