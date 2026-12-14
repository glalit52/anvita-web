import Link from "next/link";
import { ArrowRight, ArrowUpRight, Cable, GitPullRequest, ListChecks } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { WorkloadPlanner } from "./workload-planner";

export const metadata = {
  title: "AI Workers for enterprise operations",
  description: "Plan a recurring workflow, connect your business apps and review each run with Anvita AI Workers.",
};

const signup = "/login?mode=signup";
const controls = [
  { icon: Cable, title: "Connect your tools", text: "See which templates fit your connected apps and which accounts still need setup." },
  { icon: GitPullRequest, title: "Keep decisions with people", text: "Add an approval step before a worker takes an action that needs human judgment." },
  { icon: ListChecks, title: "Inspect each run", text: "Open the run history to review individual steps and investigate a failed workflow." },
];
const questions = [
  ["How do I start with an existing process?", "Choose a template, connect the accounts it requires, and run a test from your workspace. Review the steps before enabling a trigger."],
  ["What does the workload planner measure?", "It multiplies monthly task volume by the eligible share and minutes saved per eligible task, then converts the result to hours. Include review time when estimating minutes saved."],
  ["Where can I learn about the wider Anvita platform?", "Visit Anvita’s company site for Medha, Kriti and the enterprise control plane."],
];
const section = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const cta = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#5343b9] px-5 py-3 font-medium text-white hover:bg-[#413393]";

export default function Landing() {
  return (
    <div className="bg-[#fafaf7] text-[#171937]">
      <header className={section + " flex min-h-16 items-center gap-6 py-3"}>
        <Link href="/" aria-label="Anvita AI home"><Logo /></Link>
        <nav aria-label="Product navigation" className="hidden gap-6 text-sm md:flex"><a href="#workflows">Workflows</a><a href="#controls">Controls</a><a href="#faq">FAQ</a></nav>
        <div className="ml-auto flex items-center gap-3 text-sm"><Link href="/login">Sign in</Link><Link href={signup} className={cta}>Get started</Link></div>
      </header>
      <main>
        <div className="bg-[#202341] text-white">
          <div className={section + " grid items-center gap-10 py-14 lg:grid-cols-[1.18fr_1fr] lg:gap-16 lg:py-20"}>
            <div><p className="mb-6 text-sm font-medium tracking-wide text-[#c5bdfa]">Anvita AI Workers</p>
              <h1 className="max-w-2xl text-5xl font-semibold leading-[1.03] tracking-[-0.055em] sm:text-6xl lg:text-7xl">Put recurring work in capable hands.</h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#dedfed]">Build a worker for the tasks your team handles every week. Connect its apps, decide where people approve actions, and follow each run from request to result.</p>
              <div className="mt-8 flex flex-wrap items-center gap-5"><Link href={signup} className="inline-flex items-center gap-2 rounded-lg bg-[#d6cffc] px-5 py-3 font-semibold text-[#252044] hover:bg-white">Create a workspace <ArrowRight size={17} /></Link><a href="#workflows" className="underline underline-offset-4">Explore workflows</a></div>
            </div>
            <WorkloadPlanner />
          </div>
        </div>
        <section id="workflows" className={section + " py-16"}>
          <h2 className="text-4xl font-semibold tracking-tight">Where workers fit</h2>
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <article className="rounded-2xl bg-[#ece9f8] p-7"><p className="text-sm font-semibold text-[#5c48a7]">Medha · Employee operations</p><h3 className="mt-5 text-2xl font-semibold">Handle internal requests</h3><p className="mt-3 leading-relaxed">For an access request, a worker can collect the details, route them to a reviewer and record the decision. Start with a single IT or HR queue.</p></article>
            <article className="rounded-2xl bg-[#f2ebdf] p-7"><p className="text-sm font-semibold text-[#775429]">Kriti · Customer operations</p><h3 className="mt-5 text-2xl font-semibold">Coordinate customer follow-up</h3><p className="mt-3 leading-relaxed">Design a workflow that gathers account context, drafts a response and asks the account owner to review it before sending.</p></article>
          </div>
        </section>
        <section id="controls" className={section + " pb-16"}><h2 className="text-3xl font-semibold tracking-tight">From setup to oversight</h2>
          <div className="mt-8 grid gap-7 md:grid-cols-3">{controls.map(({icon: Icon, title, text}) => <article key={title} className="border-t border-[#c8c7d2] pt-5"><Icon aria-hidden size={24} className="text-[#5846ac]" /><h3 className="mt-4 text-xl font-semibold">{title}</h3><p className="mt-2 leading-relaxed text-[#535569]">{text}</p></article>)}</div>
        </section>
        <section id="faq" className={section + " grid gap-6 border-t border-[#d7d6de] py-14 md:grid-cols-[1fr_2fr]"}><h2 className="text-3xl font-semibold tracking-tight">Getting started</h2>
          <div>{questions.map(([q,a]) => <details key={q} className="border-b border-[#d7d6de] py-4 first:pt-0"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-3 leading-relaxed text-[#535569]">{a}</p></details>)}</div>
        </section>
      </main>
      <footer className="bg-[#202341] text-white"><div className={section + " flex flex-wrap items-center justify-between gap-4 py-7"}><span className="font-semibold">Anvita AI Workers</span><a href="https://anvita.ai/" className="inline-flex items-center gap-1">Visit Anvita <ArrowUpRight size={16} /></a></div></footer>
    </div>
  );
}
