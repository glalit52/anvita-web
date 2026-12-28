import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { AppLogo } from "@/components/brand/app-logo";
import { Logo } from "@/components/brand/logo";

/** Two-panel shell shared by sign-in, sign-up, forgot and reset password. */
export function AuthLayout({ children, back = { href: "/", label: "Back to site" } }: { children: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative flex min-h-dvh flex-col px-5 py-6 sm:px-10 md:px-14">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(0,102,255,0.08),transparent)]" />
        <div className="relative flex items-center justify-between">
          <Link href="/" aria-label="Medha home">
            <Logo />
          </Link>
          <Link href={back.href} className="text-[13px] font-medium text-muted-foreground hover:text-foreground">
            ← {back.label}
          </Link>
        </div>
        <main className="relative mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</main>
        <p className="relative text-center text-[11.5px] text-muted-foreground lg:text-left">© {new Date().getFullYear()} Anvita AI · Medha</p>
      </div>
      <Showcase />
    </div>
  );
}

/** Icon badge above a heading on single-purpose auth screens (check your inbox, password updated...). */
export function AuthIcon({ children, tone = "primary" }: { children: React.ReactNode; tone?: "primary" | "success" | "danger" }) {
  const tones = { primary: "bg-primary-soft text-primary", success: "bg-success-soft text-success", danger: "bg-danger-soft text-danger" };
  return <span className={`mb-6 flex size-12 items-center justify-center rounded-2xl ${tones[tone]} [&_svg]:size-6`}>{children}</span>;
}

export function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[13px] text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" /> {message}
    </p>
  );
}

export function PasswordMeter({ value }: { value: string }) {
  const score = [value.length >= 10, /[A-Z]/.test(value) && /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length;
  const label = value.length === 0 ? "At least 10 characters." : value.length < 10 ? `${10 - value.length} more character${10 - value.length === 1 ? "" : "s"} needed.` : ["Weak", "Fair", "Good", "Strong", "Strong"][score];
  const tone = value.length < 10 ? "bg-danger" : score >= 3 ? "bg-success" : "bg-saffron";
  return (
    <div className="mt-1 flex items-center gap-3">
      <div className="grid flex-1 grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1 rounded-full transition-colors ${value && i < Math.max(1, score) ? tone : "bg-border"}`} />
        ))}
      </div>
      <span className="text-[11.5px] text-muted-foreground">{label}</span>
    </div>
  );
}

const showcaseSteps = [
  { app: "gmail", title: "New request from a customer", meta: "Trigger · Gmail" },
  { app: "medha", title: "Medha drafts a reply with order context", meta: "Worker · reads Shopify and your knowledge base" },
  { app: "slack", title: "Owner approves in Slack", meta: "Approval · one tap" },
  { app: "gmail", title: "Reply sent and logged", meta: "Action · full run history" },
];

/** The right-hand panel: a static picture of how a worker run flows (no live data). */
export function Showcase() {
  return (
    <aside className="relative hidden overflow-hidden bg-[#0a0d14] text-white lg:flex lg:flex-col">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(55%_45%_at_80%_10%,rgba(0,102,255,0.35),transparent_70%),radial-gradient(45%_40%_at_10%_90%,rgba(91,192,248,0.18),transparent_70%)]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_80%)]" />
      <div className="relative flex flex-1 flex-col justify-center px-12 py-14 xl:px-20">
        <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[12px] font-medium text-[#9cc3ff]">
          <span className="size-1.5 rounded-full bg-[#5bc0f8]" /> Agent Medha · by Anvita AI
        </p>
        <h2 className="mt-6 max-w-md text-[34px] font-semibold leading-[1.12] tracking-tight">
          AI workers for the work <span className="bg-gradient-to-r from-[#5bc0f8] to-[#3d8bff] bg-clip-text text-transparent">between your apps.</span>
        </h2>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-400">Connect your tools, keep people in the loop for the decisions that matter, and see every step a worker takes.</p>

        <div className="mt-10 max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-black/40 backdrop-blur">
          <div className="mb-4 flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-300">Customer follow-up · example run</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2 py-0.5 font-medium text-emerald-300"><span className="size-1.5 rounded-full bg-emerald-400" /> Completed</span>
          </div>
          <ol className="relative space-y-4">
            <span aria-hidden className="absolute bottom-3 left-[15px] top-3 w-px bg-gradient-to-b from-[#3d8bff]/60 via-white/10 to-emerald-400/50" />
            {showcaseSteps.map((s, i) => (
              <li key={i} className="relative flex items-center gap-3">
                <AppLogo appId={s.app} size={32} className="ring-4 ring-[#0d121c]" />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-slate-100">{s.title}</span>
                  <span className="block truncate text-[12px] text-slate-500">{s.meta}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <ul className="mt-10 grid max-w-md gap-3 text-[13.5px] text-slate-300">
          {["30+ connectors, plus your own APIs and MCP servers", "Approvals before any sensitive action", "Every run recorded, step by step"].map((t) => (
            <li key={t} className="flex items-center gap-2.5"><CircleCheck className="size-4 shrink-0 text-[#5bc0f8]" />{t}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

