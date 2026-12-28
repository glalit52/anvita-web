"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";

export interface PublicPlan {
  id: "starter" | "growth" | "business" | "enterprise";
  name: string;
  description: string;
  price: number | null;
  yearlyPrice: number | null;
  credits: number;
  limits: { members: number | null; workers: number | null; connections: number | null };
  featureLabels: string[];
}

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const qty = (n: number | null, one: string, many: string) => (n === null ? `Unlimited ${many}` : `Up to ${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`);

export function PricingPlans({ plans, signedIn, salesEmail }: { plans: PublicPlan[]; signedIn: boolean; salesEmail: string }) {
  const [yearly, setYearly] = useState(false);
  return (
    <div>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm font-medium shadow-sm">
          {([false, true] as const).map((y) => (
            <button
              key={String(y)}
              type="button"
              role="radio"
              aria-checked={yearly === y}
              onClick={() => setYearly(y)}
              className={`rounded-lg px-4 py-2 transition-colors ${yearly === y ? "bg-[#0066ff] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {y ? <>Yearly <span className={yearly ? "text-blue-100" : "text-emerald-600"}>· 2 months free</span></> : "Monthly"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => {
          const featured = p.id === "growth";
          const amount = p.price === null ? null : yearly ? p.yearlyPrice ?? p.price * 10 : p.price;
          const href = p.id === "enterprise"
            ? `mailto:${salesEmail}?subject=${encodeURIComponent("Medha Enterprise enquiry")}`
            : signedIn ? "/settings/billing" : "/login?mode=signup";
          const label = p.id === "enterprise" ? "Talk to sales" : p.price === 0 ? (signedIn ? "Open billing" : "Start free") : signedIn ? `Choose ${p.name}` : `Start with ${p.name}`;
          return (
            <section
              key={p.id}
              aria-labelledby={`plan-${p.id}`}
              className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${featured ? "border-[#0066ff] ring-1 ring-[#0066ff]" : "border-slate-200"}`}
            >
              {featured && <span className="absolute -top-3 left-6 rounded-full bg-[#0066ff] px-3 py-1 text-xs font-semibold text-white">Most popular</span>}
              <h2 id={`plan-${p.id}`} className="text-lg font-semibold">{p.name}</h2>
              <p className="mt-1 min-h-10 text-sm text-slate-500">{p.description}</p>
              <div className="mt-5 min-h-16">
                {amount === null ? (
                  <p className="text-3xl font-semibold tracking-tight">Custom</p>
                ) : amount === 0 ? (
                  <p className="text-3xl font-semibold tracking-tight">Free</p>
                ) : (
                  <>
                    <p><span className="text-3xl font-semibold tracking-tight">{inr(amount)}</span><span className="text-sm text-slate-500"> / {yearly ? "year" : "month"}</span></p>
                    <p className="mt-1 text-xs text-slate-500">+ GST{yearly && p.price ? ` · ${inr(Math.round(amount / 12))} a month` : ""}</p>
                  </>
                )}
              </div>
              <Link
                href={href}
                className={`mt-5 inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${featured ? "bg-[#0066ff] text-white hover:bg-[#0052cc]" : "border border-slate-300 text-slate-800 hover:bg-slate-50"}`}
              >
                {label}
              </Link>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                {[
                  `${p.credits.toLocaleString("en-IN")} credits a month`,
                  qty(p.limits.members, "member", "members"),
                  qty(p.limits.workers, "AI Worker", "AI Workers"),
                  qty(p.limits.connections, "connected app", "connected apps"),
                  ...p.featureLabels,
                ].map((f) => (
                  <li key={f} className="flex gap-2"><Check size={16} aria-hidden className="mt-0.5 shrink-0 text-[#0066ff]" />{f}</li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
