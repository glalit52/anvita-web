import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SESSION_HINT_COOKIE } from "@/lib/session-hint";
import { brand, legal } from "@/lib/site";

export const section = "mx-auto w-full max-w-6xl px-5 sm:px-8";
export const cta = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066ff] px-5 py-3 font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-[#0052cc]";
export const signupHref = "/login?mode=signup";

/** Read on the server so signed-in visitors get the right buttons on first paint (no flash). */
export async function isSignedIn() {
  return (await cookies()).get(SESSION_HINT_COOKIE)?.value === "1";
}

const nav = [
  { href: "/#workflows", label: "Workflows" },
  { href: "/#connectors", label: "Connectors" },
  { href: "/#controls", label: "Controls" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function MarketingHeader({ signedIn, active }: { signedIn: boolean; active?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#fafafc]/80 backdrop-blur-md">
      <div className={section + " flex h-16 items-center gap-8"}>
        <Link href="/" aria-label="Medha home"><Logo /></Link>
        <nav aria-label="Product navigation" className="hidden gap-7 text-sm font-medium text-slate-600 md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active === n.href ? "page" : undefined} className={active === n.href ? "text-slate-900" : "hover:text-slate-900"}>{n.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          {signedIn ? (
            <Link href="/home" className={cta + " px-4 py-2"}><LayoutDashboard size={16} aria-hidden /> Open dashboard</Link>
          ) : (
            <><Link href="/login" className="rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">Sign in</Link><Link href={signupHref} className={cta + " px-4 py-2"}>Get started</Link></>
          )}
        </div>
      </div>
    </header>
  );
}

const columns: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  { title: "Product", links: [{ href: "/#workflows", label: "Workflows" }, { href: "/#connectors", label: "Connectors" }, { href: "/pricing", label: "Pricing" }, { href: "/#faq", label: "FAQ" }] },
  { title: "Company", links: [{ href: "/contact", label: "Contact" }, { href: brand.publisherUrl, label: "Anvita AI", external: true }] },
  { title: "Legal", links: [{ href: "/terms", label: "Terms of Service" }, { href: "/privacy", label: "Privacy Policy" }, { href: "/refunds", label: "Cancellation & Refunds" }] },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className={section + " grid gap-10 py-12 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]"}>
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs leading-relaxed text-slate-500">{brand.tagline[0].toUpperCase() + brand.tagline.slice(1)}, with approvals and a full trace of every run.</p>
        </div>
        {columns.map((c) => (
          <div key={c.title}>
            <h2 className="font-semibold text-slate-900">{c.title}</h2>
            <ul className="mt-3 space-y-2 text-slate-600">
              {c.links.map((l) => (
                <li key={l.href}>
                  {l.external
                    ? <a href={l.href} className="inline-flex items-center gap-1 hover:text-[#0066ff]">{l.label}<ArrowUpRight size={14} aria-hidden /></a>
                    : <Link href={l.href} className="hover:text-[#0066ff]">{l.label}</Link>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-100">
        <div className={section + " flex flex-wrap items-center justify-between gap-2 py-5 text-xs text-slate-500"}>
          <span>© {new Date().getFullYear()} {legal.entity}. All rights reserved.</span>
          <a href={`mailto:${brand.supportEmail}`} className="hover:text-[#0066ff]">{brand.supportEmail}</a>
        </div>
      </div>
    </footer>
  );
}
