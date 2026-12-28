"use client";
import { tourDone } from "@/components/shell/product-tour";
import { useState } from "react";
import { workspaceReturnPath } from "@/lib/return-path";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Globe, Loader2, Lock, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { AppLogo } from "@/components/brand/app-logo";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { isLive } from "@/lib/api";
import { ConnectDialog } from "@/components/integrations/dialogs";
import { appById } from "@/lib/apps";
import { cn, sleep } from "@/lib/utils";
import { useApp, useSetting } from "@/lib/store";

const roles = ["Founder / CEO", "Operations", "Finance & accounts", "Sales", "Marketing", "Customer support", "HR", "IT"];
const goals = ["Weekly business reports", "Customer support on WhatsApp", "GST & accounting work", "Sales follow-ups", "Marketing analytics", "Hiring & onboarding", "IT helpdesk", "Research"];
const homeChannels = [
  { id: "slack", label: "Slack", desc: "Add Medha to your Slack workspace" },
  { id: "whatsapp", label: "WhatsApp", desc: "Message Medha like a teammate" },
  { id: "teams", label: "Microsoft Teams", desc: "Chat and channels in Teams" },
  { id: "web", label: "Web only", desc: "Use the Medha app for now" },
];
const suggestedApps = ["gmail", "gdrive", "hubspot", "shopify", "tally", "metaads", "zendesk", "razorpay"];

const steps = ["Workspace", "About you", "Home channel", "Connect apps"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState(roles[0]);
  const [picked, setPicked] = useState<string[]>([]);
  const [channel, setChannel] = useState("slack");
  // Fall back to the live workspace (named at sign-up) once it has loaded.
  const workspaceName = useApp((s) => s.workspaceInfo.name);
  const workspaceRegion = useApp((s) => s.workspaceInfo.region);
  const [company, setCompany] = useSetting("workspace.name", workspaceName || "");
  const [region, setRegion] = useSetting("workspace.region", workspaceRegion || "India (Mumbai)");
  const [, setHomeChannel] = useSetting("workspace.homeChannel", "slack");
  const [, setGoals] = useSetting("onboarding.goals", "");
  const [dialogApp, setDialogApp] = useState<string | null>(null);
  const storeConnections = useApp((s) => s.connections);
  const updateProfile = useApp((s) => s.updateProfile);

  const next = () => {
    if (step === 1) {
      setGoals(picked.join("|"));
      updateProfile({ title: role });
    }
    if (step === 2) setHomeChannel(channel);
    setStep((s) => Math.min(s + 1, steps.length - 1));
  };

  return (
    <div className="relative min-h-dvh bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(55%_100%_at_50%_0%,rgba(0,102,255,0.10),transparent)]" />
      <header className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <span className="rounded-full border border-border bg-card px-3 py-1 text-[12px] font-medium text-muted-foreground shadow-sm">
          Step {step + 1} of {steps.length}
        </span>
      </header>
      <div className="relative mx-auto max-w-2xl px-4 pb-16">
        <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Setup progress">
          {steps.map((label, i) => (
            <li key={label} className="grid gap-2">
              <span className={`h-1.5 rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-border"}`} />
              <span className={`hidden text-[12px] font-medium sm:block ${i === step ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
            </li>
          ))}
        </ol>
        <div className="rounded-[22px] border border-border bg-card p-6 shadow-soft md:p-10">
          {step === 0 && (
            <div className="grid gap-5">
              <div>
                <h1 className="text-[24px] font-semibold tracking-tight">Workspace preferences</h1>
                <p className="mt-1 text-muted-foreground">Everyone in your company shares one Medha — one memory, one set of Workers.</p>
              </div>
              <div className="grid gap-1.5">
                <Label>Company name</Label>
                <Input value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Company name" />
              </div>
              <div className="grid gap-1.5">
                <Label>Data region</Label>
                <Select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Data region">
                  <option value="India (Mumbai)">🇮🇳 India (Mumbai) — recommended</option>
                  <option value="Europe (Frankfurt)">🇪🇺 Europe (Frankfurt)</option>
                  <option value="United States (Virginia)">🇺🇸 United States (Virginia)</option>
                </Select>
                <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
                  <Lock className="size-3" /> Preferred region for your workspace.
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-6">
              <div>
                <h1 className="text-[24px] font-semibold tracking-tight">What do you do?</h1>
                <p className="mt-1 text-muted-foreground">So Medha can suggest the right first tasks.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => (
                  <button key={r} onClick={() => setRole(r)} className={cn("rounded-full border px-3.5 py-1.5 text-[13px] cursor-pointer", role === r ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border hover:bg-subtle")}>
                    {r}
                  </button>
                ))}
              </div>
              <div>
                <p className="text-[14px] font-medium">What would you like to take off your plate?</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {goals.map((g) => {
                    const on = picked.includes(g);
                    return (
                      <button key={g} onClick={() => setPicked(on ? picked.filter((x) => x !== g) : [...picked, g])} className={cn("flex items-center gap-2.5 rounded-xl border p-3 text-left text-[13.5px] cursor-pointer", on ? "border-primary bg-primary-soft/40" : "border-border hover:bg-subtle")}>
                        <span className={cn("flex size-4 items-center justify-center rounded border", on ? "border-primary bg-primary text-white" : "border-input")}>{on && <Check className="size-3" />}</span>
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-5">
              <div>
                <h1 className="text-[24px] font-semibold tracking-tight">Where should Medha live?</h1>
                <p className="mt-1 text-muted-foreground">You can add more channels any time. The web app always works.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {homeChannels.map((c) => (
                  <button key={c.id} onClick={() => setChannel(c.id)} className={cn("flex items-center gap-3 rounded-2xl border p-4 text-left cursor-pointer", channel === c.id ? "border-primary shadow-[0_0_0_3px] shadow-primary/15" : "border-border hover:bg-subtle")}>
                    {c.id === "web" ? (
                      <span className="flex size-10 items-center justify-center rounded-[28%] bg-muted">
                        <Globe className="size-5" />
                      </span>
                    ) : (
                      <AppLogo appId={c.id} size={40} />
                    )}
                    <div>
                      <p className="text-[14px] font-medium">{c.label}</p>
                      <p className="text-[12.5px] text-muted-foreground">{c.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
              {channel === "whatsapp" && (
                <p className="rounded-xl border border-border p-4 text-sm">After onboarding, open Integrations and connect WhatsApp Business with your Meta phone number ID and access token.</p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-5">
              <div>
                <h1 className="text-[24px] font-semibold tracking-tight">Connect your apps</h1>
                <p className="mt-1 text-muted-foreground">Recommended for your goals. Medha starts with read-only access and asks before any write.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {suggestedApps.map((a) => {
                  const done = storeConnections.some((c) => c.appId === a && c.status === "healthy");
                  return (
                    <div key={a} className="flex items-center gap-3 rounded-xl border border-border p-3">
                      <AppLogo appId={a} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-medium">{appById[a]?.name}</p>
                        <p className="truncate text-[12px] text-muted-foreground">{appById[a]?.description}</p>
                      </div>
                      {done ? (
                        <span className="flex items-center gap-1 text-[12.5px] font-medium text-success">
                          <Check className="size-4" /> Done
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDialogApp(a)}
                        >
                          Connect
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="text-[12.5px] text-muted-foreground">{storeConnections.filter((c) => suggestedApps.includes(c.appId) && c.status === "healthy").length} connected</p>
              <ConnectDialog app={dialogApp ? (appById[dialogApp] ?? null) : null} onClose={() => setDialogApp(null)} returnTo="/onboarding" />
            </div>
          )}

          <div className="mt-8 flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              <ArrowLeft /> Back
            </Button>
            {step < steps.length - 1 ? (
              <div className="flex gap-2">
                {(step === 3 || step === 4) && (
                  <Button variant="ghost" onClick={next}>
                    Skip
                  </Button>
                )}
                <Button onClick={next} disabled={step === 0 && !String(company).trim()}>
                  Continue <ArrowRight />
                </Button>
              </div>
            ) : (
              <Button onClick={() => router.push(workspaceReturnPath(new URLSearchParams(window.location.search).get("next")) ?? (tourDone() ? "/home" : "/home?tour=1"))}>
                Go to Medha <ArrowRight />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
