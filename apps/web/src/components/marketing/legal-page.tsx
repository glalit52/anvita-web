import type { ReactNode } from "react";
import { MarketingFooter, MarketingHeader, isSignedIn, section } from "@/components/marketing/site-chrome";
import { brand, legal } from "@/lib/site";

export interface LegalSection { id: string; title: string; body: ReactNode }

/** Shared layout for Terms, Privacy, Refunds and Contact: title, last-updated date, contents list and sections. */
export async function LegalPage({ title, intro, sections, showUpdated = true }: { title: string; intro: ReactNode; sections: LegalSection[]; showUpdated?: boolean }) {
  const signedIn = await isSignedIn();
  return (
    <div className="min-h-dvh bg-[#fafafc] text-slate-900">
      <MarketingHeader signedIn={signedIn} />
      <main className={section + " grid gap-10 py-12 lg:grid-cols-[220px_1fr] lg:py-16"}>
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">On this page</p>
            <ol className="mt-3 space-y-2 text-sm">
              {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-slate-600 hover:text-[#0066ff]">{s.title}</a></li>)}
            </ol>
          </div>
        </nav>
        <article className="min-w-0 max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
          {showUpdated && <p className="mt-2 text-sm text-slate-500">Last updated {legal.updated}</p>}
          <div className="mt-6 text-[15px] leading-relaxed text-slate-700">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 border-t border-slate-200 pt-8 mt-8">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">{showUpdated ? `${i + 1}. ` : ""}{s.title}</h2>
              <div className="legal-body mt-3 space-y-3 text-[15px] leading-relaxed text-slate-700 [&_a]:font-medium [&_a]:text-[#0066ff] hover:[&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">{s.body}</div>
            </section>
          ))}
        </article>
      </main>
      <MarketingFooter />
    </div>
  );
}

/** "Anvita AI (registered office: …)" when an address is configured. */
export function Operator() {
  return <>{legal.entity}{legal.address ? <> (registered office: {legal.address})</> : null}</>;
}

export function SupportLink() {
  return <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>;
}
