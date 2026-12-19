"use client";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ChevronDown, Download, FileWarning, Plus, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ask } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/misc";
import { Field } from "@/components/settings/field";
import { downloadFile } from "@/lib/download";
import { useApp } from "@/lib/store";
import { boardNoticeText, CERT_IN_CATEGORIES, certInDue, certInReportText, detailedDue, fmtDateTime, fmtDuration, peopleNoticeText, stageLabel, useCompliance, useNow, type Breach } from "@/lib/compliance";
import { cn } from "@/lib/utils";
import { counselNote, SubHeader } from "./shared";

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function BreachRegister() {
  const breaches = useCompliance((s) => s.breaches);
  const [recording, setRecording] = useState(false);
  const open = breaches.filter((b) => b.stage !== "closed");
  return (
    <div>
      <SubHeader
        title="Breach register"
        description="Every personal-data breach, with the CERT-In and Data Protection Board clocks. Each step is written to the audit log."
        actions={
          <Button onClick={() => setRecording(true)}>
            <Plus /> Record a breach
          </Button>
        }
      />
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-border bg-subtle px-3 py-2 text-[12px] text-muted-foreground">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
        <span>{counselNote} Change the timers on the Overview tab.</span>
      </div>
      {breaches.length === 0 ? (
        <EmptyState icon={<ShieldAlert />} title="No breaches recorded" description="Record one the moment you notice it — the clocks start then." />
      ) : (
        <div className="grid gap-3">
          {open.length === 0 && <p className="text-[13px] text-muted-foreground">No open breaches.</p>}
          {breaches.map((b) => (
            <BreachCard key={b.id} b={b} />
          ))}
        </div>
      )}
      {recording && <RecordDialog onClose={() => setRecording(false)} />}
    </div>
  );
}

function Timer({ label, hint, due, doneAt, since, testId }: { label: string; hint: string; due?: number; doneAt?: string; since?: number; testId?: string }) {
  const now = useNow(1000);
  let value: string;
  let tone: "success" | "danger" | "warning" | "default";
  if (doneAt) {
    value = `Done ${fmtDateTime(doneAt)}`;
    tone = "success";
  } else if (due !== undefined) {
    const left = due - now;
    value = left >= 0 ? `${fmtDuration(left)} left` : `${fmtDuration(left)} overdue`;
    tone = left < 0 ? "danger" : left < 2 * 3600000 ? "warning" : "default";
  } else {
    value = `${fmtDuration(now - (since ?? now))} since discovery`;
    tone = "warning";
  }
  return (
    <div className="min-w-0 rounded-lg border border-border px-3 py-2" data-testid={testId}>
      <p className="text-[11.5px] font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-[14px] font-semibold tabular-nums", tone === "success" && "text-success", tone === "danger" && "text-danger", tone === "warning" && "text-warning")}>{value}</p>
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function BreachCard({ b }: { b: Breach }) {
  const config = useCompliance((s) => s.config);
  const update = useCompliance((s) => s.updateBreach);
  const [dialog, setDialog] = useState<"assess" | "certin" | "notify" | null>(null);
  const discovered = new Date(b.discoveredAt).getTime();
  const closed = b.stage === "closed";
  const needsCertIn = b.cyber && !b.certIn?.reportedAt;
  const notified = Boolean(b.boardIntimatedAt && b.peopleNotifiedAt);

  const close = async () => {
    const lessons = await ask({ title: `Close ${b.ref}`, description: "What did you learn, and what changes so it doesn't happen again?", confirmLabel: "Close breach", input: { label: "Lessons learned", placeholder: "e.g. Rate-limited logins and turned on breached-password checks", minLength: 10 } });
    if (!lessons) return;
    update(b.id, { stage: "closed", lessons, closedAt: new Date().toISOString() }, "closed", `Closed with lessons learned: ${lessons}`);
    toast.success(`${b.ref} closed`);
  };

  let next: React.ReactNode = null;
  if (b.stage === "recorded") next = <Button size="sm" onClick={() => setDialog("assess")}>Assess</Button>;
  else if (!closed && needsCertIn) next = <Button size="sm" onClick={() => setDialog("certin")}><FileWarning /> CERT-In report</Button>;
  else if (!closed && !notified) next = <Button size="sm" onClick={() => setDialog("notify")}>Notify Board & people</Button>;
  else if (!closed && !b.detailedReportAt)
    next = (
      <Button size="sm" onClick={() => { update(b.id, { detailedReportAt: new Date().toISOString() }, "detailed_report_filed", "Detailed report filed with the Data Protection Board"); toast.success("Detailed report marked as filed"); }}>
        Mark detailed report filed
      </Button>
    );
  else if (!closed) next = <Button size="sm" onClick={() => void close()}>Close with lessons learned</Button>;

  return (
    <Card className="p-4" data-testid={`breach-${b.ref}`} data-stage={b.stage}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">
            {b.title}{" "}
            <Badge variant={closed ? "default" : b.stage === "recorded" ? "danger" : "warning"} className="ml-1">
              {stageLabel[b.stage]}
            </Badge>{" "}
            {b.stage !== "recorded" && <Badge variant={b.severity === "high" ? "danger" : b.severity === "medium" ? "warning" : "default"}>{b.severity} severity</Badge>}{" "}
            {b.stage !== "recorded" && <Badge variant="outline">{b.cyber ? "Cyber incident" : "Not a cyber incident"}</Badge>}
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {b.ref} · noticed {fmtDateTime(b.discoveredAt)} IST · {b.peopleAffected.toLocaleString("en-IN")} people · {b.dataAffected}
          </p>
          <p className="mt-1.5 text-[13px]">{b.description}</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {b.cyber && b.certIn && (
            <Button size="sm" variant="ghost" onClick={() => setDialog("certin")}>
              CERT-In report
            </Button>
          )}
          {!closed && (b.boardNotice || notified) && (
            <Button size="sm" variant="ghost" onClick={() => setDialog("notify")}>
              Notices
            </Button>
          )}
          {next}
        </div>
      </div>

      {!closed && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(b.cyber || b.stage === "recorded") && (
            <Timer testId="certin-countdown" label={b.stage === "recorded" ? "CERT-In report (if cyber incident)" : "CERT-In report"} hint={`${config.certInHours}h from noticing · configurable`} due={discovered + config.certInHours * 3600000} doneAt={b.certIn?.reportedAt} />
          )}
          <Timer label="Board intimation" hint="Without delay (DPDP Rules 2025)" since={discovered} doneAt={b.boardIntimatedAt} />
          <Timer label="Notices to affected people" hint="Without delay (DPDP Rules 2025)" since={discovered} doneAt={b.peopleNotifiedAt} />
          <Timer label="Detailed report to the Board" hint={`${config.dpbDetailedHours}h from becoming aware · configurable`} due={detailedDue(b, config)} doneAt={b.detailedReportAt} />
        </div>
      )}
      {closed && b.lessons && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-success-soft px-3 py-2 text-[12.5px]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
          <span>
            <span className="font-medium">Lessons learned:</span> {b.lessons}
          </span>
        </p>
      )}

      <details className="group mt-3">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground">
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /> Timeline ({b.timeline.length})
        </summary>
        <ol className="mt-2 grid gap-1.5 border-l border-border pl-3">
          {b.timeline.map((t, i) => (
            <li key={i} className="text-[12px]">
              <span className="text-muted-foreground">{fmtDateTime(t.at)}</span> · {t.text}
            </li>
          ))}
        </ol>
      </details>

      {dialog === "assess" && <AssessDialog b={b} onClose={() => setDialog(null)} />}
      {dialog === "certin" && <CertInDialog b={b} onClose={() => setDialog(null)} />}
      {dialog === "notify" && <NotifyDialog b={b} onClose={() => setDialog(null)} />}
    </Card>
  );
}

function RecordDialog({ onClose }: { onClose: () => void }) {
  const record = useCompliance((s) => s.recordBreach);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dataAffected, setData] = useState("");
  const [people, setPeople] = useState("");
  const [when, setWhen] = useState(() => toLocalInput(new Date()));
  const ok = title.trim() && description.trim() && dataAffected.trim() && when;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle>Record a breach</DialogTitle>
        <DialogDescription className="mt-1">Record it as soon as you notice it. You can assess it next.</DialogDescription>
        <form
          className="mt-4 grid gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ok) return;
            const at = new Date(when);
            const b = record({ title: title.trim(), description: description.trim(), dataAffected: dataAffected.trim(), peopleAffected: Math.max(0, Number(people) || 0), discoveredAt: (isNaN(at.getTime()) ? new Date() : at).toISOString() });
            toast.success(`${b.ref} recorded — clocks started`);
            onClose();
          }}
        >
          <Field label="Short title">
            <Input aria-label="Short title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Customer list shared in a public Drive link" />
          </Field>
          <Field label="What happened">
            <Textarea aria-label="What happened" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="When you noticed it">
              <Input aria-label="When you noticed it" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </Field>
            <Field label="People affected (estimate)">
              <Input aria-label="People affected (estimate)" type="number" min={0} value={people} onChange={(e) => setPeople(e.target.value)} />
            </Field>
          </div>
          <Field label="Personal data affected">
            <Input aria-label="Personal data affected" value={dataAffected} onChange={(e) => setData(e.target.value)} placeholder="Names, mobile numbers, delivery addresses" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ok}>
              Record breach
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssessDialog({ b, onClose }: { b: Breach; onClose: () => void }) {
  const update = useCompliance((s) => s.updateBreach);
  const config = useCompliance((s) => s.config);
  const [cyber, setCyber] = useState(true);
  const [severity, setSeverity] = useState<Breach["severity"]>("medium");
  const [people, setPeople] = useState(String(b.peopleAffected));
  const [consequences, setConsequences] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle>Assess {b.ref}</DialogTitle>
        <DialogDescription className="mt-1">Decide whether CERT-In must be told and how serious this is.</DialogDescription>
        <div className="mt-4 grid gap-3.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
            <div>
              <p className="text-[13px] font-medium">Cyber security incident</p>
              <p className="text-[12px] text-muted-foreground">Report to CERT-In within {config.certInHours} hours of noticing it.</p>
            </div>
            <Switch checked={cyber} onCheckedChange={setCyber} aria-label="Cyber security incident" />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Severity">
              <Select aria-label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value as Breach["severity"])}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
            </Field>
            <Field label="People affected">
              <Input aria-label="People affected" type="number" min={0} value={people} onChange={(e) => setPeople(e.target.value)} />
            </Field>
          </div>
          <Field label="Likely consequences for people">
            <Textarea aria-label="Likely consequences for people" rows={2} value={consequences} onChange={(e) => setConsequences(e.target.value)} placeholder="e.g. Targeted phishing calls pretending to be from Kesar Foods" />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              update(b.id, { stage: "assessed", cyber, severity, peopleAffected: Math.max(0, Number(people) || 0), consequences: consequences.trim() || undefined }, "assessed", `Assessed: ${cyber ? "cyber incident" : "not a cyber incident (CERT-In not required)"}, ${severity} severity`);
              toast.success(`${b.ref} assessed`);
              onClose();
            }}
          >
            Save assessment
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CertInDialog({ b, onClose }: { b: Breach; onClose: () => void }) {
  const update = useCompliance((s) => s.updateBreach);
  const config = useCompliance((s) => s.config);
  const log = useApp((s) => s.log);
  const [incidentType, setType] = useState(b.certIn?.incidentType ?? CERT_IN_CATEGORIES[2]);
  const [systems, setSystems] = useState(b.certIn?.systems ?? "");
  const [indicators, setIndicators] = useState(b.certIn?.indicators ?? "");
  const [actions, setActions] = useState(b.certIn?.actions ?? "");
  const reported = Boolean(b.certIn?.reportedAt);
  const report = { incidentType, systems: systems.trim() || "To be confirmed", indicators: indicators.trim(), actions: actions.trim() || "Containment in progress", reportedAt: b.certIn?.reportedAt };
  const due = certInDue(b, config);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogTitle>CERT-In incident report · {b.ref}</DialogTitle>
        <DialogDescription className="mt-1">
          Draft the fields CERT-In&apos;s incident reporting form asks for, download it, and send it to incident@cert-in.org.in. Due by {fmtDateTime(new Date(due).toISOString())} IST.
        </DialogDescription>
        <div className="mt-4 grid gap-3.5">
          <Field label="Incident type (CERT-In category)">
            <Select aria-label="Incident type" value={incidentType} onChange={(e) => setType(e.target.value)} disabled={reported}>
              {CERT_IN_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Systems affected">
            <Textarea aria-label="Systems affected" rows={2} value={systems} onChange={(e) => setSystems(e.target.value)} disabled={reported} placeholder="Storefront login API (Shopify), customer database (read replica)" />
          </Field>
          <Field label="Indicators of compromise" hint="IPs, domains, file hashes, user agents.">
            <Textarea aria-label="Indicators of compromise" rows={2} value={indicators} onChange={(e) => setIndicators(e.target.value)} disabled={reported} placeholder="185.220.101.0/24; user-agent python-requests/2.31" />
          </Field>
          <Field label="Actions taken">
            <Textarea aria-label="Actions taken" rows={2} value={actions} onChange={(e) => setActions(e.target.value)} disabled={reported} placeholder="Blocked IPs at WAF, forced password reset for affected accounts" />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => {
              downloadFile(`${b.ref}-cert-in-incident-report.md`, certInReportText(b, report, config), "text/markdown;charset=utf-8");
              log("compliance.breach.certin_report_downloaded", b.ref);
            }}
          >
            <Download /> Download report
          </Button>
          {!reported && (
            <Button
              onClick={() => {
                const at = new Date().toISOString();
                update(b.id, { stage: "certin_reported", certIn: { ...report, reportedAt: at } }, "certin_reported", `Reported to CERT-In (${incidentType})`);
                toast.success("Marked as reported to CERT-In");
                onClose();
              }}
            >
              Mark reported to CERT-In
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NotifyDialog({ b, onClose }: { b: Breach; onClose: () => void }) {
  const update = useCompliance((s) => s.updateBreach);
  const config = useCompliance((s) => s.config);
  const [board, setBoard] = useState(b.boardNotice ?? boardNoticeText(b, config));
  const [people, setPeople] = useState(b.peopleNotice ?? peopleNoticeText(b, config));
  const finish = (patch: Partial<Breach>) => {
    const next = { ...b, ...patch };
    return next.boardIntimatedAt && next.peopleNotifiedAt && b.stage !== "notified" ? { ...patch, stage: "notified" as const } : patch;
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogTitle>Notify the Board and affected people · {b.ref}</DialogTitle>
        <DialogDescription className="mt-1">Drafts from the breach record — edit before sending. Both are due without delay; the detailed report to the Board within {config.dpbDetailedHours} hours.</DialogDescription>
        <div className="mt-4 grid gap-4">
          <Field label="Intimation to the Data Protection Board">
            <Textarea aria-label="Intimation to the Data Protection Board" rows={8} value={board} onChange={(e) => setBoard(e.target.value)} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => downloadFile(`${b.ref}-board-intimation.txt`, board)}>
              <Download /> Download
            </Button>
            {b.boardIntimatedAt ? (
              <Badge variant="success">Board intimated {fmtDateTime(b.boardIntimatedAt)}</Badge>
            ) : (
              <Button size="sm" onClick={() => { update(b.id, finish({ boardIntimatedAt: new Date().toISOString(), boardNotice: board }), "board_intimated", "Data Protection Board intimated"); toast.success("Board intimation recorded"); }}>
                Mark Board intimated
              </Button>
            )}
          </div>
          <Field label={`Notice to affected people (${b.peopleAffected.toLocaleString("en-IN")})`}>
            <Textarea aria-label="Notice to affected people" rows={8} value={people} onChange={(e) => setPeople(e.target.value)} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => downloadFile(`${b.ref}-notice-to-affected-people.txt`, people)}>
              <Download /> Download
            </Button>
            {b.peopleNotifiedAt ? (
              <Badge variant="success">People notified {fmtDateTime(b.peopleNotifiedAt)}</Badge>
            ) : (
              <Button size="sm" onClick={() => { update(b.id, finish({ peopleNotifiedAt: new Date().toISOString(), peopleNotice: people }), "people_notified", `${b.peopleAffected.toLocaleString("en-IN")} affected people notified`); toast.success("Notices to people recorded"); }}>
                Mark people notified
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
