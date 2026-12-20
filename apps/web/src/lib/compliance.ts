import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isLive } from "./api";
import { useApp } from "./store";

/**
 * Compliance centre: DPDP consent notices, data-principal requests, the personal-data breach register
 * (with CERT-In and Data Protection Board timers) and SOC 2 / ISO 27001 evidence.
 *
 * Demo mode keeps these records in the browser. Live mode needs the backend endpoints listed in
 * docs/backend-requests.md (section 6). Timers and SLAs are configurable: they follow the CERT-In
 * Directions (2022) and our reading of the DPDP Rules 2025 — confirm them with counsel.
 */

// ---------- Types ----------

export interface ComplianceConfig {
  dpoName: string;
  dpoEmail: string;
  dpoPhone: string;
  certInPoc: string;
  /** Days to answer access / correction / erasure / nomination requests. */
  requestSlaDays: number;
  /** Days to resolve grievances. */
  grievanceSlaDays: number;
  /** CERT-In reporting window for cyber incidents (hours from noticing). */
  certInHours: number;
  /** Detailed report to the Data Protection Board (hours from becoming aware). */
  dpbDetailedHours: number;
  /** Manual checklist items the team marks as done. */
  manual: Record<string, boolean>;
  consentRecords: number;
}

export type NoticeStatus = "published" | "superseded";
export interface ConsentNotice {
  id: string;
  family: string; // notices with the same family are versions of one notice
  title: string;
  purpose: string;
  dataItems: string[];
  retention: string;
  rights: string;
  languages: string[];
  version: number;
  publishedAt: string;
  publishedBy: string;
  status: NoticeStatus;
  body: string;
}

export type RequestType = "access" | "correction" | "erasure" | "grievance" | "nominate";
export type RequestStatus = "new" | "verifying" | "in_progress" | "fulfilled" | "rejected";
export interface PrincipalRequest {
  id: string;
  ref: string;
  type: RequestType;
  requester: string;
  contact: string;
  channel: "Email" | "WhatsApp" | "Web form" | "Phone";
  details: string;
  receivedAt: string;
  dueAt: string;
  status: RequestStatus;
  verified: boolean;
  assignee?: string;
  resolution?: string;
  closedAt?: string;
}

export type BreachStage = "recorded" | "assessed" | "certin_reported" | "notified" | "closed";
export interface CertInReport {
  incidentType: string;
  systems: string;
  indicators: string;
  actions: string;
  reportedAt?: string;
}
export interface Breach {
  id: string;
  ref: string;
  title: string;
  discoveredAt: string;
  description: string;
  dataAffected: string;
  peopleAffected: number;
  cyber: boolean;
  severity: "low" | "medium" | "high";
  stage: BreachStage;
  consequences?: string;
  certIn?: CertInReport;
  boardIntimatedAt?: string;
  peopleNotifiedAt?: string;
  detailedReportAt?: string;
  boardNotice?: string;
  peopleNotice?: string;
  lessons?: string;
  closedAt?: string;
  timeline: { at: string; text: string }[];
}

export interface EvidenceItem {
  id: string;
  name: string;
  source: "auto" | "upload";
  owner: string;
  freshnessDays: number;
  collectedAt?: string;
}
export interface Control {
  id: string;
  soc2: string;
  iso: string;
  title: string;
  evidence: EvidenceItem[];
}

// ---------- Helpers ----------

const DAY = 86400000;
const HOUR = 3600000;
const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 9)}`;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * HOUR).toISOString();
const addDays = (iso: string, d: number) => new Date(new Date(iso).getTime() + d * DAY).toISOString();

export const requestTypeLabel: Record<RequestType, string> = {
  access: "Access",
  correction: "Correction",
  erasure: "Erasure",
  grievance: "Grievance",
  nominate: "Nominate",
};
export const requestStatusLabel: Record<RequestStatus, string> = {
  new: "New",
  verifying: "Verifying identity",
  in_progress: "In progress",
  fulfilled: "Fulfilled",
  rejected: "Rejected",
};
export const stageLabel: Record<BreachStage, string> = {
  recorded: "Recorded",
  assessed: "Assessed",
  certin_reported: "CERT-In reported",
  notified: "Board & people notified",
  closed: "Closed",
};

/** Incident categories from the CERT-In Directions under section 70B(6) of the IT Act (28 April 2022). */
export const CERT_IN_CATEGORIES = [
  "Targeted scanning/probing of critical networks/systems",
  "Compromise of critical systems/information",
  "Unauthorised access of IT systems/data",
  "Defacement of website or intrusion into a website and unauthorised changes",
  "Malicious code attacks (virus, worm, trojan, bots, spyware, ransomware, cryptominers)",
  "Attack on servers (database, mail, DNS) and network devices (routers)",
  "Identity theft, spoofing and phishing attacks",
  "Denial of Service (DoS) and Distributed Denial of Service (DDoS) attacks",
  "Attacks on critical infrastructure, SCADA, operational technology systems and wireless networks",
  "Attacks on applications such as e-governance, e-commerce etc.",
  "Data breach",
  "Data leak",
  "Attacks on Internet of Things (IoT) devices and associated systems, networks, software, servers",
  "Attacks or incidents affecting digital payment systems",
  "Attacks through malicious mobile apps",
  "Fake mobile apps",
  "Unauthorised access to social media accounts",
  "Attacks or malicious/suspicious activities affecting cloud computing systems/servers/software/applications",
  "Attacks or malicious/suspicious activities affecting Big Data, blockchain, virtual assets, robotics, 3D/4D printing, additive manufacturing or drones",
  "Attacks or malicious/suspicious activities affecting systems/servers/software/applications related to Artificial Intelligence and Machine Learning",
];

export const INDIAN_LANGUAGES = ["Marathi", "Gujarati", "Tamil", "Telugu", "Kannada", "Malayalam", "Bengali", "Punjabi", "Odia", "Assamese", "Urdu"];

export const DEFAULT_RIGHTS =
  "You can ask us for a summary of your personal data and who we have shared it with, ask us to correct, complete, update or erase it, withdraw your consent at any time (as easily as you gave it), nominate someone to exercise these rights if you die or cannot act, and raise a grievance with us. If you are not satisfied with our answer, you can complain to the Data Protection Board of India.";

const languageLine: Record<string, string> = {
  Hindi: "यह सूचना हिंदी में भी उपलब्ध है।",
  Marathi: "ही सूचना मराठीतही उपलब्ध आहे.",
};

/** Builds a plain-language DPDP notice from its parts (a template, not AI). */
export function noticeBody(n: { title: string; purpose: string; dataItems: string[]; retention: string; rights: string; languages: string[]; version: number }, cfg: Pick<ComplianceConfig, "dpoName" | "dpoEmail" | "dpoPhone">, company = "Kesar Foods Pvt Ltd") {
  const extra = n.languages.filter((l) => l !== "English");
  return [
    `# ${n.title}`,
    `${company} · Notice version ${n.version}`,
    `## Why we are asking`,
    `We will use your personal data only to ${n.purpose.trim().replace(/^to\s+/i, "").replace(/\.$/, "")}. We will not use it for anything else without asking you again.`,
    `## What we will collect`,
    n.dataItems.map((d) => `- ${d}`).join("\n"),
    `## How long we keep it`,
    n.retention.trim(),
    `## Your rights`,
    n.rights.trim(),
    `## Withdraw consent or contact us`,
    `To withdraw consent or use any of these rights, write to our Data Protection Officer, ${cfg.dpoName}, at ${cfg.dpoEmail}${cfg.dpoPhone ? ` or call ${cfg.dpoPhone}` : ""}. Withdrawing does not affect what we did before you withdrew.`,
    `## Languages`,
    `This notice is available in ${n.languages.join(", ")}.${extra.map((l) => (languageLine[l] ? `\n${languageLine[l]}` : "")).join("")}`,
  ].join("\n\n");
}

export function certInReportText(b: Breach, r: CertInReport, cfg: ComplianceConfig, company = "Kesar Foods Pvt Ltd") {
  return [
    `# CERT-In incident report — ${b.ref}`,
    `To: incident@cert-in.org.in`,
    `Organisation: ${company}`,
    `Point of contact: ${cfg.certInPoc}`,
    `Time the incident was noticed: ${fmtDateTime(b.discoveredAt)} IST`,
    `Time of this report: ${fmtDateTime(new Date().toISOString())} IST`,
    `## Type of incident`,
    r.incidentType,
    `## Description`,
    b.description,
    `## Systems affected`,
    r.systems,
    `## Indicators of compromise`,
    r.indicators || "None identified yet",
    `## Actions taken`,
    r.actions,
    `## Personal data affected`,
    `${b.dataAffected} — about ${b.peopleAffected.toLocaleString("en-IN")} people`,
    `---`,
    `Use CERT-In's current Incident Reporting Form when filing; this draft lists the fields it asks for. Logs are retained for 180 days in India and available to CERT-In on request.`,
  ].join("\n\n");
}

export function boardNoticeText(b: Breach, cfg: ComplianceConfig, company = "Kesar Foods Pvt Ltd") {
  return `Intimation of personal data breach — ${company}

To: Data Protection Board of India

${company}, as Data Fiduciary, intimates a personal data breach noticed on ${fmtDateTime(b.discoveredAt)} IST.

Description: ${b.description}
Nature and extent: ${b.dataAffected}; about ${b.peopleAffected.toLocaleString("en-IN")} Data Principals.
Timing and location: noticed ${fmtDateTime(b.discoveredAt)} IST.
Likely impact: ${b.consequences || "Being assessed."}

A detailed report (facts, mitigation, findings on the cause and the people responsible, steps to prevent recurrence, and the notices sent to affected people) will follow within ${cfg.dpbDetailedHours} hours of becoming aware.

Contact: ${cfg.dpoName}, Data Protection Officer — ${cfg.dpoEmail}`;
}

export function peopleNoticeText(b: Breach, cfg: ComplianceConfig, company = "Kesar Foods Pvt Ltd") {
  return `Subject: Important — a security incident involving your data

Dear customer,

On ${fmtDate(b.discoveredAt)} we found that ${b.description.charAt(0).toLowerCase() + b.description.slice(1).replace(/\.$/, "")}. This may have involved your ${b.dataAffected.toLowerCase()}.

What this could mean for you: ${b.consequences || "we are still assessing the impact."}

What we have done: we have contained the incident and are working with security experts.

What you can do: be careful of calls, emails or WhatsApp messages asking for OTPs or payments in our name. ${company} will never ask for your OTP or card PIN.

If you have questions, contact our Data Protection Officer, ${cfg.dpoName}, at ${cfg.dpoEmail}${cfg.dpoPhone ? ` or ${cfg.dpoPhone}` : ""}.

— ${company}`;
}

export const noticeFamily = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "notice";

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
}
/** "3h 12m", "2d 4h", "45m 10s". */
export function fmtDuration(ms: number) {
  const s = Math.max(0, Math.floor(Math.abs(ms) / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

export function isOpenRequest(r: PrincipalRequest) {
  return r.status !== "fulfilled" && r.status !== "rejected";
}
export function isOverdue(r: PrincipalRequest, now = Date.now()) {
  return isOpenRequest(r) && new Date(r.dueAt).getTime() < now;
}

export function evidenceState(e: EvidenceItem, now = Date.now()): "fresh" | "stale" | "missing" {
  if (!e.collectedAt) return "missing";
  return new Date(e.collectedAt).getTime() + e.freshnessDays * DAY < now ? "stale" : "fresh";
}
export function evidenceDue(e: EvidenceItem) {
  return e.collectedAt ? addDays(e.collectedAt, e.freshnessDays) : undefined;
}

export function certInDue(b: Breach, cfg: ComplianceConfig) {
  return new Date(b.discoveredAt).getTime() + cfg.certInHours * HOUR;
}
export function detailedDue(b: Breach, cfg: ComplianceConfig) {
  return new Date(b.discoveredAt).getTime() + cfg.dpbDetailedHours * HOUR;
}

/** Re-renders every `ms` so countdowns tick. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const audit = (action: string, target: string) => useApp.getState().log(action, target);

// ---------- Seed (Kesar Foods Pvt Ltd) ----------

const seedConfig = (): ComplianceConfig => ({
  dpoName: "Anita Rao",
  dpoEmail: "dpo@kesarfoods.in",
  dpoPhone: "+91 22 4890 1120",
  certInPoc: "Rahul Verma, IT & Security · rahul@kesarfoods.in · +91 98200 41377",
  requestSlaDays: 30,
  grievanceSlaDays: 30,
  certInHours: 6,
  dpbDetailedHours: 72,
  manual: { children: false, processors: true, breachProcedure: true },
  consentRecords: 18420,
});

function seedNotices(): ConsentNotice[] {
  const cfg = seedConfig();
  const mk = (family: string, title: string, purpose: string, dataItems: string[], retention: string, version: number, at: string, status: NoticeStatus, languages = ["English", "Hindi", "Marathi"]): ConsentNotice => ({
    id: `cn-${family}-v${version}`,
    family,
    title,
    purpose,
    dataItems,
    retention,
    rights: DEFAULT_RIGHTS,
    languages,
    version,
    publishedAt: at,
    publishedBy: "Anita Rao",
    status,
    body: noticeBody({ title, purpose, dataItems, retention, rights: DEFAULT_RIGHTS, languages, version }, cfg),
  });
  const orders = ["Name", "Mobile number", "Email address", "Delivery address", "Order history", "Payment status (not card details)"];
  return [
    mk("orders", "Orders and delivery", "process your orders, deliver them, send order and delivery updates on WhatsApp and SMS, and handle returns and refunds", orders, "We keep order records for 8 years because GST and company law require it. Contact details used only for delivery updates are deleted 3 years after your last order.", 3, daysAgo(41), "published"),
    mk("orders", "Orders and delivery", "process your orders and deliver them", orders.slice(0, 4), "We keep order records for 8 years because GST law requires it.", 2, daysAgo(190), "superseded", ["English", "Hindi"]),
    mk("marketing", "Offers on WhatsApp and email", "send you offers, festive hampers and new product launches on WhatsApp and email", ["Name", "Mobile number", "Email address", "City", "Products you bought"], "Until you withdraw consent, or 2 years after your last purchase, whichever is earlier.", 2, daysAgo(18), "published"),
    mk("support", "Customer support with Medha", "answer your questions and complaints through our AI assistant Medha and our support team, and improve answers using past conversations", ["Name", "Mobile number", "Order number", "Messages you send us", "Call recordings (phone support)"], "Conversations are deleted after 180 days. Complaint records are kept for 3 years.", 1, daysAgo(64), "published"),
  ];
}

function seedRequests(cfg = seedConfig()): PrincipalRequest[] {
  const r = (p: Omit<PrincipalRequest, "dueAt"> & { dueAt?: string }): PrincipalRequest => ({ dueAt: addDays(p.receivedAt, p.type === "grievance" ? cfg.grievanceSlaDays : cfg.requestSlaDays), ...p });
  return [
    r({ id: "dpr-1", ref: "DPR-2026-041", type: "erasure", requester: "Sneha Iyer", contact: "sneha.iyer@gmail.com", channel: "Email", details: "Delete my account and all marketing data. I no longer order from Kesar.", receivedAt: daysAgo(33), status: "verifying", verified: false, assignee: "Anita Rao" }),
    r({ id: "dpr-2", ref: "DPR-2026-044", type: "grievance", requester: "Lakshmi Narayanan", contact: "+91 98401 22785", channel: "WhatsApp", details: "Still getting offer messages on WhatsApp two weeks after I replied STOP.", receivedAt: daysAgo(19), status: "in_progress", verified: true, assignee: "Neha Iyer" }),
    r({ id: "dpr-3", ref: "DPR-2026-046", type: "access", requester: "Rohan Mehta", contact: "rohan.mehta@outlook.com", channel: "Web form", details: "Please share what data you hold about me and which companies you shared it with.", receivedAt: daysAgo(12), status: "in_progress", verified: true, assignee: "Anita Rao" }),
    r({ id: "dpr-4", ref: "DPR-2026-047", type: "correction", requester: "Farhan Qureshi", contact: "farhan.q@yahoo.co.in", channel: "Email", details: "My delivery address has the wrong pincode (should be 400050).", receivedAt: daysAgo(3), status: "new", verified: false }),
    r({ id: "dpr-5", ref: "DPR-2026-038", type: "nominate", requester: "Harpreet Kaur", contact: "harpreet.kaur@gmail.com", channel: "Web form", details: "Nominate my son Gurpreet Singh to exercise my rights.", receivedAt: daysAgo(44), status: "fulfilled", verified: true, assignee: "Anita Rao", resolution: "Nominee recorded against the customer profile; confirmation emailed.", closedAt: daysAgo(39) }),
    r({ id: "dpr-6", ref: "DPR-2026-036", type: "erasure", requester: "Vikram Joshi", contact: "vjoshi@rediffmail.com", channel: "Phone", details: "Erase all my order history.", receivedAt: daysAgo(52), status: "rejected", verified: true, assignee: "Anita Rao", resolution: "Invoices must be kept for 8 years under GST and company law (legal obligation). Marketing data erased; order records retained and restricted.", closedAt: daysAgo(47) }),
  ];
}

function seedBreaches(): Breach[] {
  return [
    {
      id: "br-1",
      ref: "BR-2026-007",
      title: "Credential-stuffing on customer accounts",
      discoveredAt: hoursAgo(2.5),
      description: "Automated login attempts from rotating IPs succeeded on a number of customer accounts that reused passwords leaked elsewhere.",
      dataAffected: "Names, mobile numbers, delivery addresses and order history",
      peopleAffected: 1340,
      cyber: true,
      severity: "high",
      stage: "assessed",
      consequences: "Affected customers may receive targeted phishing or fake delivery calls.",
      timeline: [
        { at: hoursAgo(2.5), text: "Recorded by Rahul Verma after a WAF alert" },
        { at: hoursAgo(1.6), text: "Assessed: cyber incident, high severity" },
      ],
    },
    {
      id: "br-2",
      ref: "BR-2026-004",
      title: "Order confirmations emailed to the wrong customers",
      discoveredAt: daysAgo(46),
      description: "A template bug in the email tool sent 212 order confirmations to the previous customer in the batch.",
      dataAffected: "Names, delivery addresses and order items",
      peopleAffected: 212,
      cyber: false,
      severity: "medium",
      stage: "closed",
      consequences: "Low: no payment data; addresses exposed to one other customer each.",
      boardIntimatedAt: daysAgo(45.9),
      peopleNotifiedAt: daysAgo(45.8),
      detailedReportAt: daysAgo(44),
      lessons: "Added a recipient check to the email template and a staging send before bulk sends.",
      closedAt: daysAgo(30),
      timeline: [
        { at: daysAgo(46), text: "Recorded by Neha Iyer after customer complaints" },
        { at: daysAgo(45.95), text: "Assessed: not a cyber incident (CERT-In not required)" },
        { at: daysAgo(45.8), text: "Board intimated and 212 people notified" },
        { at: daysAgo(44), text: "Detailed report filed with the Board" },
        { at: daysAgo(30), text: "Closed with lessons learned" },
      ],
    },
  ];
}

const ev = (id: string, name: string, source: "auto" | "upload", owner: string, freshnessDays: number, collectedDaysAgo?: number): EvidenceItem => ({
  id,
  name,
  source,
  owner,
  freshnessDays,
  collectedAt: collectedDaysAgo === undefined ? undefined : daysAgo(collectedDaysAgo),
});

function seedControls(): Control[] {
  const AR = "Anita Rao";
  const RD = "Rahul Verma";
  const PS = "Priya Sharma";
  const AN = "Anvita";
  return [
    { id: "c1", soc2: "CC1.1", iso: "A.5.1", title: "Information security policy", evidence: [ev("e1", "Signed information security policy", "upload", AR, 365, 120)] },
    { id: "c2", soc2: "CC1.4", iso: "A.6.3", title: "Security awareness training", evidence: [ev("e2", "Training completion records", "upload", PS, 365, 400)] },
    { id: "c3", soc2: "CC2.2", iso: "A.5.2", title: "Security roles and responsibilities", evidence: [ev("e3", "RACI and DPO appointment letter", "upload", AR, 365, 90)] },
    { id: "c4", soc2: "CC2.1", iso: "A.5.9", title: "Inventory of information assets", evidence: [ev("e4", "Asset and data inventory", "upload", RD, 180)] },
    { id: "c5", soc2: "CC3.2", iso: "Cl. 6.1.2", title: "Risk assessment", evidence: [ev("e5", "Annual risk register", "upload", RD, 365, 200)] },
    { id: "c6", soc2: "CC4.1", iso: "A.5.35", title: "Independent review of security", evidence: [ev("e6", "Internal audit report", "upload", AR, 365)] },
    { id: "c7", soc2: "CC6.1", iso: "A.5.15", title: "Access control and SSO", evidence: [ev("e7", "SSO enforcement settings", "auto", AN, 30, 1)] },
    { id: "c8", soc2: "CC6.2", iso: "A.5.16", title: "Identity lifecycle (joiners and leavers)", evidence: [ev("e8", "SCIM provisioning log", "auto", AN, 30, 1)] },
    { id: "c9", soc2: "CC6.3", iso: "A.5.18", title: "Periodic access reviews", evidence: [ev("e9", "Quarterly access review (members & roles)", "auto", AN, 90, 97)] },
    { id: "c10", soc2: "CC6.1", iso: "A.8.5", title: "Secure authentication (2-step verification)", evidence: [ev("e10", "2-step verification policy", "auto", AN, 30, 1)] },
    { id: "c11", soc2: "CC6.1", iso: "A.8.24", title: "Encryption at rest and in transit", evidence: [ev("e11", "Encryption settings (AES-256, TLS 1.2+)", "auto", AN, 30, 1)] },
    { id: "c12", soc2: "CC6.6", iso: "A.8.20", title: "Network security", evidence: [ev("e12", "Firewall and VPC configuration review", "upload", RD, 180, 60)] },
    { id: "c13", soc2: "CC6.7", iso: "A.8.12", title: "Data leakage prevention", evidence: [ev("e13", "PII redaction settings", "auto", AN, 30, 1)] },
    { id: "c14", soc2: "CC6.8", iso: "A.8.7", title: "Protection against malware", evidence: [ev("e14", "Endpoint protection coverage report", "upload", RD, 90, 20)] },
    { id: "c15", soc2: "CC6.5", iso: "A.7.14", title: "Secure disposal of equipment", evidence: [ev("e15", "Device disposal certificates", "upload", RD, 365)] },
    { id: "c16", soc2: "CC7.1", iso: "A.8.9", title: "Configuration management", evidence: [ev("e16", "Hardening baseline", "upload", RD, 180, 150)] },
    { id: "c17", soc2: "CC7.2", iso: "A.8.15", title: "Logging (180 days, India)", evidence: [ev("e17", "Audit log export", "auto", AN, 30, 2)] },
    { id: "c18", soc2: "CC7.2", iso: "A.8.16", title: "Monitoring activities", evidence: [ev("e18", "Monthly alert review", "upload", RD, 30, 41)] },
    { id: "c19", soc2: "CC7.3", iso: "A.5.24", title: "Incident management planning", evidence: [ev("e19", "Breach register export", "auto", AN, 30, 3), ev("e19b", "Incident response plan", "upload", AR, 365, 75)] },
    { id: "c20", soc2: "CC7.4", iso: "A.5.26", title: "Response to incidents", evidence: [ev("e20", "Closed incident reports with lessons learned", "auto", AN, 90, 30)] },
    { id: "c21", soc2: "CC8.1", iso: "A.8.32", title: "Change management and approvals", evidence: [ev("e21", "Approval policies (Policies & approvals)", "auto", AN, 30, 1)] },
    { id: "c22", soc2: "CC8.1", iso: "A.8.25", title: "Secure development lifecycle", evidence: [ev("e22", "Code review and release records", "upload", RD, 90, 45)] },
    { id: "c23", soc2: "CC9.2", iso: "A.5.19", title: "Supplier security", evidence: [ev("e23", "Vendor risk assessments", "upload", AR, 365, 210)] },
    { id: "c24", soc2: "CC9.2", iso: "A.5.20", title: "Supplier agreements (processor contracts)", evidence: [ev("e24", "Signed DPAs with processors", "upload", AR, 365, 140)] },
    { id: "c25", soc2: "A1.2", iso: "A.8.13", title: "Information backup", evidence: [ev("e25", "Backup restore test", "upload", RD, 90, 95)] },
    { id: "c26", soc2: "A1.3", iso: "A.5.30", title: "Business continuity and DR", evidence: [ev("e26", "DR test report", "upload", RD, 365)] },
    { id: "c27", soc2: "C1.2", iso: "A.8.10", title: "Information deletion and retention", evidence: [ev("e27", "Retention settings and erasure log", "auto", AN, 30, 1)] },
    { id: "c28", soc2: "P2.1", iso: "A.5.34", title: "Privacy and protection of personal data", evidence: [ev("e28", "Consent notice versions and request log", "auto", AN, 30, 1)] },
  ];
}

// ---------- Store ----------

interface ComplianceState {
  config: ComplianceConfig;
  notices: ConsentNotice[];
  requests: PrincipalRequest[];
  breaches: Breach[];
  controls: Control[];
  setConfig: (patch: Partial<ComplianceConfig>) => void;
  setManual: (key: string, done: boolean) => void;
  publishNotice: (n: Omit<ConsentNotice, "id" | "version" | "publishedAt" | "publishedBy" | "status" | "body" | "family"> & { family?: string }) => ConsentNotice;
  logRequest: (r: Pick<PrincipalRequest, "type" | "requester" | "contact" | "channel" | "details">) => PrincipalRequest;
  updateRequest: (id: string, patch: Partial<PrincipalRequest>, action: string, note?: string) => void;
  recordBreach: (b: Pick<Breach, "title" | "description" | "dataAffected" | "peopleAffected" | "discoveredAt">) => Breach;
  updateBreach: (id: string, patch: Partial<Breach>, action: string, note: string) => void;
  collect: (controlId: string, evidenceId: string) => void;
  reset: () => void;
}

const seed = () => {
  const config = seedConfig();
  return { config, notices: seedNotices(), requests: seedRequests(config), breaches: seedBreaches(), controls: seedControls() };
};

export const useCompliance = create<ComplianceState>()(
  persist(
    (set, get) => ({
      ...seed(),
      setConfig: (patch) => {
        set((s) => ({ config: { ...s.config, ...patch } }));
        audit("compliance.settings.updated", Object.keys(patch).join(", "));
      },
      setManual: (key, done) => {
        set((s) => ({ config: { ...s.config, manual: { ...s.config.manual, [key]: done } } }));
        audit("compliance.checklist.updated", `${key} → ${done ? "done" : "to do"}`);
      },
      publishNotice: (input) => {
        const s = get();
        const family = input.family ?? noticeFamily(input.title);
        const prev = s.notices.filter((n) => n.family === family);
        const version = prev.reduce((m, n) => Math.max(m, n.version), 0) + 1;
        const notice: ConsentNotice = {
          ...input,
          family,
          id: uid("cn-"),
          version,
          publishedAt: new Date().toISOString(),
          publishedBy: useApp.getState().profile.name,
          status: "published",
          body: noticeBody({ ...input, version }, s.config),
        };
        set({ notices: [notice, ...s.notices.map((n) => (n.family === family && n.status === "published" ? { ...n, status: "superseded" as const } : n))] });
        audit("compliance.notice.published", `${notice.title} v${version}`);
        return notice;
      },
      logRequest: (input) => {
        const s = get();
        const n = s.requests.length + 41;
        const receivedAt = new Date().toISOString();
        const req: PrincipalRequest = {
          ...input,
          id: uid("dpr-"),
          ref: `DPR-2026-${String(n + 7).padStart(3, "0")}`,
          receivedAt,
          dueAt: addDays(receivedAt, input.type === "grievance" ? s.config.grievanceSlaDays : s.config.requestSlaDays),
          status: "new",
          verified: false,
        };
        set({ requests: [req, ...s.requests] });
        audit("compliance.request.logged", `${req.ref} · ${requestTypeLabel[req.type]} · ${req.requester}`);
        return req;
      },
      updateRequest: (id, patch, action, note) => {
        const r = get().requests.find((x) => x.id === id);
        set((s) => ({ requests: s.requests.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
        if (r) audit(`compliance.request.${action}`, `${r.ref}${note ? ` · ${note}` : ""}`);
      },
      recordBreach: (input) => {
        const s = get();
        const b: Breach = {
          ...input,
          id: uid("br-"),
          ref: `BR-2026-${String(s.breaches.length + 6).padStart(3, "0")}`,
          cyber: false,
          severity: "medium",
          stage: "recorded",
          timeline: [{ at: new Date().toISOString(), text: `Recorded by ${useApp.getState().profile.name}` }],
        };
        set({ breaches: [b, ...s.breaches] });
        audit("compliance.breach.recorded", `${b.ref} · ${b.title}`);
        return b;
      },
      updateBreach: (id, patch, action, note) => {
        const b = get().breaches.find((x) => x.id === id);
        set((s) => ({ breaches: s.breaches.map((x) => (x.id === id ? { ...x, ...patch, timeline: [...x.timeline, { at: new Date().toISOString(), text: note }] } : x)) }));
        if (b) audit(`compliance.breach.${action}`, `${b.ref} · ${note}`);
      },
      collect: (controlId, evidenceId) => {
        const c = get().controls.find((x) => x.id === controlId);
        const e = c?.evidence.find((x) => x.id === evidenceId);
        set((s) => ({
          controls: s.controls.map((x) => (x.id === controlId ? { ...x, evidence: x.evidence.map((y) => (y.id === evidenceId ? { ...y, collectedAt: new Date().toISOString() } : y)) } : x)),
        }));
        if (c && e) audit("compliance.evidence.collected", `${c.soc2} / ${c.iso} · ${e.name}`);
      },
      reset: () => set(seed()),
    }),
    { name: "anvita-compliance-v1", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

/** Load saved compliance records after mount (keeps server and first client render identical). */
export function useComplianceHydration() {
  useEffect(() => {
    if (!isLive()) void useCompliance.persist.rehydrate();
  }, []);
}

// ---------- Derived posture ----------

export interface ChecklistItem {
  key: string;
  label: string;
  detail: string;
  done: boolean;
  manual?: boolean;
  /** A tab on this page, or a route elsewhere in Settings. */
  link: { tab: string } | { href: string; label: string };
}

export function dpdpChecklist(s: Pick<ComplianceState, "config" | "notices" | "requests" | "breaches">, retentionDays: string, now = Date.now()): ChecklistItem[] {
  const published = s.notices.filter((n) => n.status === "published");
  const overdueGrievances = s.requests.filter((r) => r.type === "grievance" && isOverdue(r, now)).length;
  const multilingual = published.every((n) => n.languages.length >= 2);
  return [
    { key: "notice", label: "Notice published", detail: published.length ? `${published.length} notices live${multilingual ? " in English and Hindi" : ""}` : "No published notice", done: published.length > 0, link: { tab: "notices" } },
    { key: "consent", label: "Consent records kept", detail: `${s.config.consentRecords.toLocaleString("en-IN")} consents logged against notice versions`, done: s.config.consentRecords > 0 && published.length > 0, link: { tab: "notices" } },
    { key: "dpo", label: "DPO contact published", detail: s.config.dpoEmail ? `${s.config.dpoName} · ${s.config.dpoEmail}` : "Add your DPO's contact", done: Boolean(s.config.dpoName && s.config.dpoEmail), link: { tab: "overview" } },
    { key: "children", label: "Children's data", detail: s.config.manual.children ? "Age gate and verifiable parental consent in place" : "Confirm an age gate and verifiable parental consent for under-18s", done: Boolean(s.config.manual.children), manual: true, link: { tab: "notices" } },
    { key: "retention", label: "Retention limits", detail: `Conversations deleted after ${retentionDays} days; notices state retention`, done: Number(retentionDays) > 0, link: { href: "/settings/security", label: "Security & SSO" } },
    { key: "processors", label: "Processor contracts", detail: s.config.manual.processors ? "DPAs signed with processors (Anvita, payment, logistics)" : "Sign DPAs with every processor", done: Boolean(s.config.manual.processors), manual: true, link: { tab: "evidence" } },
    { key: "breachProcedure", label: "Breach procedure", detail: `CERT-In ${s.config.certInHours}h and Board ${s.config.dpbDetailedHours}h timers configured`, done: Boolean(s.config.manual.breachProcedure), manual: true, link: { tab: "breaches" } },
    { key: "grievance", label: "Grievance redressal timeline", detail: overdueGrievances ? `${overdueGrievances} grievance${overdueGrievances > 1 ? "s" : ""} past your ${s.config.grievanceSlaDays}-day SLA` : `All grievances within your ${s.config.grievanceSlaDays}-day SLA`, done: overdueGrievances === 0, link: { tab: "requests" } },
  ];
}

export function certInChecks(s: Pick<ComplianceState, "config" | "breaches">, retentionDays: string, now = Date.now()) {
  const late = s.breaches.filter((b) => b.cyber && !b.certIn?.reportedAt && b.stage !== "closed" && certInDue(b, s.config) < now).length;
  return [
    { label: "Point of contact designated", done: Boolean(s.config.certInPoc) },
    { label: `Reporting timer set to ${s.config.certInHours} hours`, done: s.config.certInHours <= 6 },
    { label: "Logs kept 180 days in India", done: Number(retentionDays) >= 180 },
    { label: "Clocks synced to NTP (Anvita)", done: true },
    { label: "No cyber incident past its reporting window", done: late === 0 },
  ];
}

export function evidenceCoverage(controls: Control[], now = Date.now()) {
  const items = controls.flatMap((c) => c.evidence);
  const fresh = items.filter((e) => evidenceState(e, now) === "fresh").length;
  return { fresh, total: items.length, pct: items.length ? Math.round((fresh / items.length) * 100) : 0 };
}
