"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, CircleCheck, CircleDashed, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Field } from "@/components/settings/field";
import { useSetting } from "@/lib/store";
import { certInChecks, certInDue, detailedDue, dpdpChecklist, evidenceCoverage, evidenceDue, evidenceState, fmtDate, fmtDuration, isOpenRequest, requestTypeLabel, useCompliance, useNow, type ComplianceConfig } from "@/lib/compliance";
import { cn } from "@/lib/utils";
import { counselNote, SubHeader } from "./shared";

export function ComplianceOverview({ onTab }: { onTab: (tab: string) => void }) {
  const s = useCompliance();
  const [retention] = useSetting<string>("security.retentionDays", "180");
  const now = useNow(30000);
  const checklist = dpdpChecklist(s, retention, now);
  const certIn = certInChecks(s, retention, now);
  const cov = evidenceCoverage(s.controls, now);
  const pct = (xs: { done: boolean }[]) => Math.round((xs.filter((x) => x.done).length / xs.length) * 100);
  const dpdpPct = pct(checklist);
  const certPct = pct(certIn);

  const deadlines: { id: string; label: string; detail: string; at: number; tab: string }[] = [];
  for (const r of s.requests.filter(isOpenRequest)) deadlines.push({ id: r.id, label: `${requestTypeLabel[r.type]} request · ${r.requester}`, detail: `${r.ref} · your configured SLA`, at: new Date(r.dueAt).getTime(), tab: "requests" });
  for (const b of s.breaches.filter((x) => x.stage !== "closed")) {
    if (b.cyber && !b.certIn?.reportedAt) deadlines.push({ id: `${b.id}-cert`, label: `CERT-In report · ${b.ref}`, detail: `${s.config.certInHours}h from noticing`, at: certInDue(b, s.config), tab: "breaches" });
    if (!b.detailedReportAt) deadlines.push({ id: `${b.id}-dpb`, label: `Detailed report to the Board · ${b.ref}`, detail: `${s.config.dpbDetailedHours}h from becoming aware`, at: detailedDue(b, s.config), tab: "breaches" });
  }
  for (const c of s.controls)
    for (const e of c.evidence) {
      const due = evidenceDue(e);
      if (due && new Date(due).getTime() - now < 30 * 86400000) deadlines.push({ id: e.id, label: `Refresh evidence · ${e.name}`, detail: `${c.soc2} / ${c.iso}`, at: new Date(due).getTime(), tab: "evidence" });
    }
  deadlines.sort((a, b) => a.at - b.at);
  const missing = s.controls.flatMap((c) => c.evidence).filter((e) => evidenceState(e, now) === "missing").length;

  const scores = [
    { key: "dpdp", title: "DPDP readiness", value: dpdpPct, hint: `${checklist.filter((c) => c.done).length} of ${checklist.length} obligations met`, tab: "overview", anchor: "dpdp-checklist" },
    { key: "certin", title: "CERT-In readiness", value: certPct, hint: `${certIn.filter((c) => c.done).length} of ${certIn.length} checks pass`, tab: "breaches" },
    { key: "evidence", title: "SOC 2 / ISO 27001 evidence", value: cov.pct, hint: `${cov.fresh} of ${cov.total} items fresh${missing ? ` · ${missing} missing` : ""}`, tab: "evidence" },
  ];

  return (
    <div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {scores.map((x) => (
          <Card key={x.key} className="p-4" data-testid={`score-${x.key}`}>
            <p className="text-[12px] font-medium text-muted-foreground">{x.title}</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">{x.value}%</p>
            <Progress className="mt-2" value={x.value} tone={x.value >= 80 ? "success" : x.value >= 50 ? "warning" : "danger"} />
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[12px] text-muted-foreground">{x.hint}</p>
              {x.tab !== "overview" && (
                <Button variant="link" size="sm" className="text-[12px]" onClick={() => onTab(x.tab)} aria-label={`Open ${x.title}`}>
                  Open <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <SubHeader title="Upcoming deadlines" description="From open requests, breaches and evidence due for refresh." />
      <Card className="divide-y divide-border">
        {deadlines.length === 0 && <p className="px-5 py-4 text-[13px] text-muted-foreground">Nothing due. Nice.</p>}
        {deadlines.slice(0, 6).map((d) => {
          const left = d.at - now;
          const overdue = left < 0;
          return (
            <button key={d.id} onClick={() => onTab(d.tab)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left hover:bg-subtle">
              <Clock className={cn("size-4 shrink-0", overdue ? "text-danger" : left < 86400000 * 3 ? "text-warning" : "text-muted-foreground")} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium">{d.label}</p>
                <p className="truncate text-[12px] text-muted-foreground">{d.detail} · due {fmtDate(new Date(d.at).toISOString())}</p>
              </div>
              <Badge variant={overdue ? "danger" : left < 86400000 * 3 ? "warning" : "default"}>{overdue ? `${fmtDuration(left)} overdue` : `${fmtDuration(left)} left`}</Badge>
            </button>
          );
        })}
      </Card>

      <div id="dpdp-checklist">
        <SubHeader title="DPDP Act obligations" description="Digital Personal Data Protection Act 2023 and Rules 2025 — what a Data Fiduciary must have in place." />
      </div>
      <Card className="divide-y divide-border">
        {checklist.map((c) => (
          <div key={c.key} className="flex flex-wrap items-center gap-3 px-5 py-3.5" data-testid={`dpdp-${c.key}`} data-done={c.done}>
            {c.done ? <CircleCheck className="size-4 shrink-0 text-success" /> : <CircleDashed className="size-4 shrink-0 text-warning" />}
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-medium">
                {c.label} {c.done ? <Badge variant="success" className="ml-1">Done</Badge> : <Badge variant="warning" className="ml-1">Needs attention</Badge>}
              </p>
              <p className="text-[12px] text-muted-foreground">{c.detail}</p>
            </div>
            <div className="flex gap-1">
              {c.manual && (
                <Button size="sm" variant="ghost" onClick={() => { s.setManual(c.key, !c.done); toast.success(`${c.label} marked ${c.done ? "to do" : "done"}`); }}>
                  {c.done ? "Undo" : "Mark done"}
                </Button>
              )}
              {"href" in c.link ? (
                <Button size="sm" variant="outline" asChild>
                  <Link href={c.link.href} aria-label={`${c.label}: open ${c.link.label}`}>{c.link.label}</Link>
                </Button>
              ) : c.link.tab === "overview" ? (
                <Button size="sm" variant="outline" onClick={() => document.getElementById("compliance-contacts")?.scrollIntoView({ behavior: "smooth" })} aria-label={`${c.label}: edit contacts`}>
                  Edit
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => onTab((c.link as { tab: string }).tab)} aria-label={`${c.label}: open`}>
                  Open
                </Button>
              )}
            </div>
          </div>
        ))}
      </Card>

      <SubHeader title="CERT-In readiness" description="Directions under section 70B(6) of the IT Act." />
      <Card className="grid gap-2 px-5 py-4 sm:grid-cols-2">
        {certIn.map((c) => (
          <div key={c.label} className="flex items-center gap-2 text-[13px]">
            {c.done ? <CircleCheck className="size-4 shrink-0 text-success" /> : <CircleDashed className="size-4 shrink-0 text-warning" />}
            {c.label}
          </div>
        ))}
      </Card>

      <ContactsAndTimers key={JSON.stringify(s.config)} config={s.config} />
    </div>
  );
}

function ContactsAndTimers({ config }: { config: ComplianceConfig }) {
  const setConfig = useCompliance((s) => s.setConfig);
  const [f, setF] = useState(config);
  const num = (k: keyof ComplianceConfig) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Math.max(1, Number(e.target.value) || 1) });
  const str = (k: keyof ComplianceConfig) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div id="compliance-contacts">
      <SubHeader title="Contacts, SLAs and timers" description={counselNote} />
      <Card className="p-5">
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const changed = Object.fromEntries(Object.entries(f).filter(([k, v]) => k !== "manual" && config[k as keyof ComplianceConfig] !== v)) as Partial<ComplianceConfig>;
            if (!Object.keys(changed).length) return toast("No changes");
            setConfig(changed);
            toast.success("Compliance settings saved");
          }}
        >
          <Field label="Data Protection Officer">
            <Input aria-label="Data Protection Officer" value={f.dpoName} onChange={str("dpoName")} />
          </Field>
          <Field label="DPO email">
            <Input aria-label="DPO email" type="email" value={f.dpoEmail} onChange={str("dpoEmail")} />
          </Field>
          <Field label="DPO phone">
            <Input aria-label="DPO phone" value={f.dpoPhone} onChange={str("dpoPhone")} />
          </Field>
          <Field label="CERT-In point of contact">
            <Input aria-label="CERT-In point of contact" value={f.certInPoc} onChange={str("certInPoc")} />
          </Field>
          <Field label="Request SLA (days)" hint="Access, correction, erasure and nomination. Your configured SLA.">
            <Input aria-label="Request SLA (days)" type="number" min={1} value={f.requestSlaDays} onChange={num("requestSlaDays")} />
          </Field>
          <Field label="Grievance SLA (days)" hint="Rules text on this is unverified — default 30 days. Your configured SLA.">
            <Input aria-label="Grievance SLA (days)" type="number" min={1} value={f.grievanceSlaDays} onChange={num("grievanceSlaDays")} />
          </Field>
          <Field label="CERT-In reporting window (hours)" hint="CERT-In Directions 2022: 6 hours from noticing.">
            <Input aria-label="CERT-In reporting window (hours)" type="number" min={1} value={f.certInHours} onChange={num("certInHours")} />
          </Field>
          <Field label="Board detailed report (hours)" hint="DPDP Rules 2025: 72 hours from becoming aware.">
            <Input aria-label="Board detailed report (hours)" type="number" min={1} value={f.dpbDetailedHours} onChange={num("dpbDetailedHours")} />
          </Field>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
