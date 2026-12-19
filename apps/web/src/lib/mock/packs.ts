import type { InteractionType } from "../types";

/** Department packs for the marketplace in demo mode. Live mode loads the same shape from the API (`GET /packs`). */

export interface PackEmployee {
  id: string;
  name: string;
  emoji: string;
  description: string;
  apps: string[];
  interaction: InteractionType;
}

export interface PackPolicy {
  name: string;
  appliesTo: string;
  condition: string;
  effect: "allow" | "approve" | "deny";
  approvers?: string;
}

export interface Pack {
  id: string;
  name: string;
  emoji: string;
  department?: string;
  description: string;
  notes: string | null;
  installed: boolean;
  employees: PackEmployee[];
  knowledge: string[];
  policies: string[];
  /** Demo-only detail (live mode may omit these). */
  frameworks?: string[];
  guardrails?: string[];
  starterTasks?: string[];
  policyRules?: PackPolicy[];
}

type E = [name: string, emoji: string, description: string, apps: string[], interaction: InteractionType];

function pack(p: Omit<Pack, "installed" | "employees" | "policies" | "notes"> & { notes?: string; employees: E[]; policyRules: PackPolicy[] }): Pack {
  return {
    ...p,
    notes: p.notes ?? null,
    installed: false,
    policies: p.policyRules.map((r) => r.name),
    employees: p.employees.map(([name, emoji, description, apps, interaction]) => ({
      id: `${p.id}:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name,
      emoji,
      description,
      apps,
      interaction,
    })),
  };
}

export const DEMO_PACKS: Pack[] = [
  pack({
    id: "security",
    name: "Cyber Security",
    emoji: "🛡️",
    department: "Security & Risk",
    description: "Alert triage, phishing response, vulnerability prioritisation, access reviews and incident reporting — containment only with approval.",
    frameworks: ["ISO/IEC 27001:2022", "SOC 2", "CERT-In Directions 2022 (6-hour reporting)", "NIST CSF 2.0", "CVSS v3.1"],
    guardrails: [
      "Read-only by default; disabling users, isolating hosts or blocking indicators always needs a human approval",
      "Drafts CERT-In incident reports within the 6-hour window but never submits them",
      "Never pastes secrets, tokens or full logs containing credentials into chat",
    ],
    starterTasks: ["Triage the last 24 hours of high-severity alerts", "Analyse this suspicious email and its headers", "Prioritise this week's vulnerability scan by exploitability", "Draft a CERT-In incident report for this event"],
    knowledge: ["Incident response runbook", "Asset inventory", "Access policy"],
    policyRules: [
      { name: "Containment needs security lead approval", appliesTo: "security.contain*", condition: "always", effect: "approve", approvers: "Security lead" },
      { name: "No deletions from security tools", appliesTo: "security.*delete*", condition: "always", effect: "deny" },
    ],
    employees: [
      ["SOC Alert Triage Analyst", "🚨", "Groups SIEM/EDR alerts, enriches indicators and escalates real incidents with evidence.", ["okta", "jira", "slack"], "queue"],
      ["Phishing Response Analyst", "🎣", "Inspects reported emails, headers and links; quarantines with approval and notifies the reporter.", ["gmail", "outlook", "slack"], "queue"],
      ["Vulnerability Triage Analyst", "🧯", "Scores findings with CVSS and exploitability, assigns owners and tracks SLAs in Jira.", ["jira", "github"], "scheduled"],
      ["Quarterly Access Reviewer", "🔐", "Pulls user access from Okta and apps, asks managers to certify and flags leavers.", ["okta", "slack"], "scheduled"],
      ["Incident Response Coordinator", "📟", "Runs the incident timeline, status updates and the CERT-In report draft.", ["slack", "jira"], "chat"],
    ],
  }),
  pack({
    id: "compliance",
    name: "Risk & Compliance",
    emoji: "⚖️",
    department: "Security & Risk",
    description: "SOC 2 / ISO evidence, security questionnaires, DPDP privacy requests, policy attestations and third-party risk.",
    frameworks: ["DPDP Act 2023 & DPDP Rules 2025", "SOC 2", "ISO/IEC 27001 & 42001", "GDPR", "RBI / SEBI outsourcing guidelines"],
    guardrails: [
      "Answers questionnaires only from approved policies and past answers, with citations; unknowns are flagged, never invented",
      "Data-principal requests (access, correction, erasure) are verified before any data is shared",
      "Breach notices to the Data Protection Board and users are drafted for a human to send",
    ],
    starterTasks: ["Answer this vendor security questionnaire from our policies", "Collect SOC 2 evidence for access reviews this quarter", "Process this DPDP erasure request", "Assess this new vendor's risk"],
    knowledge: ["Information security policies", "Past questionnaire answers", "Records of processing"],
    policyRules: [
      { name: "Privacy request responses need DPO approval", appliesTo: "email.send", condition: "thread is a data-principal request", effect: "approve", approvers: "Data Protection Officer" },
    ],
    employees: [
      ["Security Questionnaire Responder", "📝", "Fills SIG, CAIQ and custom questionnaires from approved answers with citations.", ["gdrive", "notion"], "document"],
      ["SOC 2 / ISO Evidence Collector", "🗂️", "Gathers screenshots, exports and tickets per control and files them for the auditor.", ["jira", "github", "gdrive"], "scheduled"],
      ["Privacy Requests Officer (DPDP)", "🔏", "Logs, verifies and fulfils data-principal requests within the statutory timelines.", ["gmail", "zendesk"], "queue"],
      ["Policy Attestation Tracker", "✅", "Sends policies for annual acknowledgement and chases pending staff.", ["slack", "gmail"], "scheduled"],
      ["Third-Party Risk Assessor", "🏢", "Scores vendors on security, data handling and concentration risk.", ["gdrive", "web"], "queue"],
    ],
  }),
  pack({
    id: "tax",
    name: "India Tax (GST, TDS, ITR)",
    emoji: "🏛️",
    department: "Finance",
    description: "GSTR-1/1A/3B preparation, 2B reconciliation, ITC tracking, TDS working and the statutory calendar.",
    frameworks: ["CGST Act 2017 & Rules", "GSTR-2B / IMS", "Income-tax Act 2025 (from 1 Apr 2026)", "E-invoicing (IRN) & e-way bill rules"],
    guardrails: [
      "Medha prepares returns; a person files them through your GST Suvidha Provider with OTP or DSC — never auto-filed",
      "GSTR-3B liability flows from GSTR-1; corrections go through GSTR-1A, not 3B",
      "Every figure comes from Tally/books exports or the portal file, calculated exactly, never estimated",
    ],
    starterTasks: ["Reconcile this month's purchase register with GSTR-2B", "Prepare GSTR-1 from this month's sales register", "List vendors with missing invoices in 2B and draft follow-ups", "Compute TDS on these vendor payments"],
    notes: "Filing needs your GST Suvidha Provider connection and a person to authorise with OTP or DSC.",
    knowledge: ["GST rate & HSN master", "Vendor master", "Statutory calendar"],
    policyRules: [
      { name: "Statutory filings need owner approval", appliesTo: "tax.file*", condition: "always", effect: "approve", approvers: "Owner" },
      { name: "Vendor follow-up emails need finance approval", appliesTo: "email.send", condition: "recipient is a vendor", effect: "approve", approvers: "Finance lead" },
    ],
    employees: [
      ["GST Reconciliation Specialist", "🔁", "Matches books with GSTR-2B by GSTIN and invoice, quantifies ITC at risk and chases vendors.", ["tally", "gdrive", "gmail"], "scheduled"],
      ["GSTR-1 & 3B Preparer", "🧾", "Builds return-ready summaries from the sales register with HSN and B2B/B2C splits.", ["tally", "gsheets"], "document"],
      ["TDS Compliance Officer", "🧮", "Computes TDS by section, prepares challans and the quarterly return working.", ["tally", "razorpay"], "scheduled"],
      ["Statutory Compliance Calendar", "📅", "Tracks GST, TDS, PF, ESI and ROC due dates and reminds owners in advance.", ["gcal", "slack"], "scheduled"],
      ["Income Tax Return Prep", "📑", "Prepares the ITR working from books and Form 26AS/AIS for review.", ["tally", "gdrive"], "document"],
    ],
  }),
  pack({
    id: "finance",
    name: "Finance & Accounting",
    emoji: "📒",
    department: "Finance",
    description: "Accounts payable with 3-way match, bank reconciliation, collections, month-end close and expense audit.",
    frameworks: ["Ind AS", "Companies Act 2013", "MSMED Act (45-day payment rule)"],
    guardrails: [
      "Payments and refunds always need human approval; amounts above your threshold need two approvers",
      "Duplicate and mismatched invoices are held for review, never posted",
      "Vendor bank-detail changes are verified out of band before use",
    ],
    starterTasks: ["Process this week's vendor invoices", "Reconcile last month's bank statement", "List overdue receivables and draft reminders", "Prepare the month-end close checklist"],
    knowledge: ["Chart of accounts", "Approval matrix", "Vendor master"],
    policyRules: [
      { name: "Payments need approval", appliesTo: "payments.*", condition: "always", effect: "approve", approvers: "Finance lead" },
      { name: "Large payments need two approvers", appliesTo: "payments.*", condition: "amount > ₹1,00,000", effect: "approve", approvers: "Finance lead + Owner" },
    ],
    employees: [
      ["Accounts Payable Clerk", "📥", "Extracts invoice fields, 3-way matches with PO and GRN, and posts vouchers in Tally.", ["gmail", "tally"], "queue"],
      ["Bank Reconciliation Analyst", "🏦", "Matches bank lines to the ledger and explains every difference.", ["tally", "gsheets"], "scheduled"],
      ["Receivables & Collections", "💸", "Chases overdue invoices on email and WhatsApp with UPI links and promise-to-pay tracking.", ["razorpay", "whatsapp", "tally"], "scheduled"],
      ["Month-End Close Coordinator", "🗓️", "Runs the close checklist, accruals and flux analysis with owners.", ["tally", "slack"], "scheduled"],
      ["Expense Claim Auditor", "🔍", "Checks claims against policy, receipts and duplicates before payout.", ["gdrive", "slack"], "queue"],
    ],
  }),
  pack({
    id: "audit",
    name: "Internal Audit",
    emoji: "🔎",
    department: "Finance",
    description: "Journal-entry testing with Benford analysis, statistical sampling, controls testing and vendor-master reviews.",
    frameworks: ["Companies Act 2013 §138", "CARO 2020", "IFC / SOX-style controls", "SA 530 (audit sampling)"],
    guardrails: ["Read-only access to books; never edits entries", "Every exception links to the source document", "Findings are drafts until the audit lead signs off"],
    starterTasks: ["Run Benford analysis on this year's journal entries", "Pick a statistical sample of 60 payments for testing", "Review the vendor master for duplicates and risky changes", "Draft CARO observations from these findings"],
    knowledge: ["Risk & control matrix", "Prior audit reports"],
    policyRules: [{ name: "Audit workers are read-only in accounting systems", appliesTo: "tally.*", condition: "action writes data", effect: "deny" }],
    employees: [
      ["Journal Entry Tester", "📊", "Flags unusual entries: round amounts, weekend posting, Benford outliers, manual overrides.", ["tally", "gsheets"], "document"],
      ["Controls Tester (IFC)", "🧪", "Tests key controls on samples and documents pass/fail evidence.", ["gdrive", "jira"], "queue"],
      ["Vendor Master Auditor", "🧷", "Finds duplicate vendors, bank-detail changes and employee-vendor conflicts.", ["tally", "zoho"], "document"],
    ],
  }),
  pack({
    id: "hr",
    name: "HR & People",
    emoji: "🧑‍🤝‍🧑",
    department: "People",
    description: "Onboarding and offboarding, leave and payroll queries, the HR helpdesk, offer letters and recruiting.",
    frameworks: ["Labour Codes 2025", "EPF & ESI", "POSH Act 2013", "DPDP Act 2023 (employee data)"],
    guardrails: [
      "Harassment or POSH-related messages go straight to the Internal Committee contact, never handled by Medha",
      "Salary and personal data are shown only to the employee and HR",
      "Offer letters and terminations always need HR approval",
      "Candidate screening ignores age, gender, religion, caste and other protected attributes",
    ],
    starterTasks: ["Onboard the new joiner starting Monday", "Answer leave balance questions in #hr-help", "Pre-check this month's payroll for anomalies", "Shortlist candidates for the Brand Manager role"],
    knowledge: ["Employee handbook", "Leave policy", "Payroll calendar"],
    policyRules: [
      { name: "Offers and exits need HR approval", appliesTo: "hr.offer*", condition: "always", effect: "approve", approvers: "HR lead" },
      { name: "Never message candidates in bulk without approval", appliesTo: "messaging.*", condition: "recipients > 10", effect: "approve", approvers: "HR lead" },
    ],
    employees: [
      ["Onboarding Coordinator", "🎒", "Creates accounts, shares the handbook, schedules day-one and answers first-week questions.", ["darwinbox", "okta", "gcal", "slack"], "chat"],
      ["HR Policy Helpdesk", "💬", "Answers leave, reimbursement and policy questions with citations from the handbook.", ["slack", "teams", "notion"], "chat"],
      ["Payroll Pre-check", "🧾", "Compares payroll with attendance and last month; flags anomalies before it runs.", ["darwinbox", "gsheets"], "scheduled"],
      ["Recruiter", "🤝", "Screens résumés against the JD, runs WhatsApp pre-screens and schedules interviews.", ["gmail", "gcal", "whatsapp"], "queue"],
      ["Offboarding Coordinator", "👋", "Revokes access, recovers assets and prepares the full-and-final checklist.", ["okta", "darwinbox", "jira"], "chat"],
    ],
  }),
  pack({
    id: "healthcare",
    name: "Healthcare Administration",
    emoji: "🏥",
    department: "Healthcare",
    description: "Appointments with emergency routing, intake, insurance pre-auth and claims packets, coding review and clinical note drafting — admin only, clinician sign-off.",
    frameworks: ["HIPAA", "ABDM / ABHA", "DPDP Act 2023 (health data)", "IRDAI cashless & pre-auth norms", "ICD-10"],
    guardrails: [
      "Never diagnoses, triages clinically or gives treatment advice",
      "Emergency words (chest pain, breathing trouble, suicide) trigger an immediate handoff with emergency numbers",
      "Patient messages and clinical notes are drafts that a clinician approves",
      "Minimum necessary patient data; health records stay in the regulated-data region",
    ],
    starterTasks: ["Book follow-up appointments for today's discharges", "Prepare the pre-auth packet for this admission", "Review coding on yesterday's claims", "Draft a discharge summary from these clinician notes"],
    notes: "Turn on Regulated-data mode in Settings → Security before connecting patient systems.",
    knowledge: ["Doctor schedules", "Insurer pre-auth requirements", "Patient FAQs"],
    policyRules: [
      { name: "Patient messages need clinician approval", appliesTo: "health.notify*", condition: "always", effect: "approve", approvers: "Clinician" },
      { name: "No bulk patient messages", appliesTo: "messaging.*", condition: "recipients > 1 and patient data", effect: "deny" },
    ],
    employees: [
      ["Patient Appointment Coordinator", "📆", "Books and reschedules on WhatsApp and phone, with emergency routing to staff.", ["whatsapp", "gcal"], "voice"],
      ["Patient Intake Assistant", "🗒️", "Collects demographics, ABHA ID and insurance details before the visit.", ["whatsapp", "gdrive"], "chat"],
      ["Insurance Pre-Auth & Claims Assistant", "🧾", "Assembles pre-auth and claim packets per insurer rules and tracks queries.", ["gmail", "gdrive"], "queue"],
      ["Medical Coding Reviewer", "🏷️", "Checks ICD-10 and procedure codes against documentation before claims go out.", ["gdrive"], "queue"],
      ["Clinical Documentation Assistant", "🩺", "Drafts visit notes and discharge summaries from clinician input for sign-off.", ["gdrive"], "document"],
    ],
  }),
  pack({
    id: "sales",
    name: "Sales",
    emoji: "🤝",
    department: "Revenue",
    description: "Lead research and scoring, personalised outreach drafts, deal desk approvals, call notes to CRM and renewals.",
    frameworks: ["DPDP Act 2023 (consent for outreach)", "TRAI TCCCPR (commercial messages)", "CAN-SPAM / GDPR for global prospects"],
    guardrails: ["First-touch emails are drafts until the owner approves", "Respects opt-outs and DND; no messages to unconsented numbers", "Discounts beyond your deal-desk matrix need approval"],
    starterTasks: ["Research today's inbound leads and score ICP fit", "Draft first emails for the top 10 leads", "Clean up CRM duplicates and stale deals", "Prepare renewal briefs for next month's accounts"],
    knowledge: ["ICP & personas", "Pricing & discount matrix", "Case studies"],
    policyRules: [
      { name: "Outreach needs owner approval", appliesTo: "email.send", condition: "recipient is a prospect", effect: "approve", approvers: "Deal owner" },
      { name: "Discounts above 15% need approval", appliesTo: "crm.*", condition: "discount > 15%", effect: "approve", approvers: "Sales head" },
    ],
    employees: [
      ["Lead Research SDR", "🎯", "Enriches leads with web research, scores ICP fit and drafts personalised outreach.", ["hubspot", "web", "gmail"], "queue"],
      ["Deal Desk & Discount Approvals", "🏷️", "Checks quotes against the discount matrix and routes exceptions.", ["hubspot", "slack"], "queue"],
      ["Sales Call Notes to CRM", "📞", "Turns call recordings into notes, next steps and CRM updates.", ["hubspot", "gcal"], "chat"],
      ["CRM Hygiene Agent", "🧹", "Merges duplicates, fixes stages and flags stale deals weekly.", ["hubspot", "salesforce"], "scheduled"],
      ["Renewals & Expansion Agent", "🔄", "Builds renewal briefs with usage and risk, and drafts outreach.", ["hubspot", "gmail"], "scheduled"],
    ],
  }),
  pack({
    id: "marketing",
    name: "Marketing",
    emoji: "📣",
    department: "Revenue",
    description: "Ad and campaign performance, on-brand content, SEO briefs, social calendars and competitor watch.",
    frameworks: ["ASCI advertising code", "DPDP Act 2023 (marketing consent)", "Platform ad policies (Meta, Google)"],
    guardrails: ["Budget changes and publishing always need approval", "Claims in copy must be backed by a source in the brand knowledge base", "No customer personal data in ad audiences without consent"],
    starterTasks: ["Analyse last week's Meta and Google Ads performance", "Write five on-brand Diwali social posts", "Create an SEO brief for 'corporate gifting'", "Summarise what competitors launched this month"],
    knowledge: ["Brand voice guide", "Product catalogue", "Campaign history"],
    policyRules: [{ name: "Ad budget changes need approval", appliesTo: "ads.*", condition: "budget changes", effect: "approve", approvers: "Marketing head" }],
    employees: [
      ["Marketing Performance Analyst", "📈", "Joins ad spend with CRM and sales to report ROAS and CAC weekly.", ["metaads", "googleads", "ga4", "hubspot"], "scheduled"],
      ["Content Studio", "✍️", "Writes blogs, emails and social posts in your brand voice, in English and Hindi.", ["gdrive", "notion"], "chat"],
      ["SEO Brief Writer", "🔎", "Researches keywords and competitors and writes briefs for writers.", ["web", "gdrive"], "document"],
      ["Competitor Watch", "👀", "Tracks competitor pricing, launches and ads, and posts a weekly digest.", ["web", "slack"], "scheduled"],
    ],
  }),
  pack({
    id: "support-it",
    name: "Customer Support & IT",
    emoji: "🎧",
    department: "Operations",
    description: "Customer support on WhatsApp and web, ticket triage, and the internal IT helpdesk over chat or phone.",
    frameworks: ["Consumer Protection (E-Commerce) Rules 2020", "DPDP Act 2023", "ISO/IEC 20000 practices"],
    guardrails: ["Refunds above your threshold need approval", "Angry or vulnerable customers are handed to a person with a summary", "Password resets only after identity verification"],
    starterTasks: ["Answer order-status questions on WhatsApp", "Triage today's open tickets by urgency", "Reset passwords from the IT line after verification", "Summarise this week's top complaint themes"],
    knowledge: ["Help centre & policies", "Product catalogue", "IT runbooks"],
    policyRules: [{ name: "Refunds above ₹5,000 need approval", appliesTo: "payments.refund", condition: "amount > ₹5,000", effect: "approve", approvers: "Support lead" }],
    employees: [
      ["Customer Support Agent", "💬", "Resolves order, return and product questions in the customer's language with citations.", ["whatsapp", "shopify", "zendesk"], "chat"],
      ["Ticket Triage", "🗃️", "Tags, prioritises and routes tickets, and drafts first responses.", ["zendesk", "freshdesk"], "queue"],
      ["IT Helpdesk", "🛠️", "Handles password resets, access requests and how-to questions over chat or phone.", ["okta", "jira", "slack"], "voice"],
    ],
  }),
  pack({
    id: "legal-ops",
    name: "Legal & Procurement",
    emoji: "📜",
    department: "Operations",
    description: "Contract review against your playbook, NDA triage, purchase requests and vendor onboarding.",
    frameworks: ["Indian Contract Act 1872", "Companies Act 2013 (related parties)", "DPDP Act 2023 (processor contracts)"],
    guardrails: ["Reviews are not legal advice; a lawyer approves anything outside the playbook", "Never signs or sends contracts on its own", "Purchase orders follow the approval matrix"],
    starterTasks: ["Review this MSA against our playbook", "Triage incoming NDAs and redline the risky ones", "Approve or route this purchase request", "Onboard this new vendor with KYC checks"],
    knowledge: ["Contract playbook", "Clause library", "Approval matrix"],
    policyRules: [{ name: "Purchase orders need budget-owner approval", appliesTo: "procurement.po_*", condition: "always", effect: "approve", approvers: "Budget owner" }],
    employees: [
      ["Contract Review Assistant", "🧑‍⚖️", "Compares contracts with your playbook and suggests redlines with reasons.", ["gdrive", "notion"], "document"],
      ["NDA Triage", "📄", "Approves standard NDAs and routes non-standard ones with highlighted clauses.", ["gmail", "gdrive"], "queue"],
      ["Purchase Request Approver", "🛒", "Checks budget, vendor and policy, then routes purchase requests for approval.", ["zoho", "slack"], "queue"],
      ["Vendor Onboarding & KYC", "🪪", "Collects PAN, GSTIN and bank proofs and validates them before setup.", ["gmail", "tally"], "queue"],
    ],
  }),
  pack({
    id: "leadership",
    name: "Leadership",
    emoji: "☀️",
    department: "Operations",
    description: "Founder's morning briefing, weekly business report, board-pack drafts and standup summaries.",
    frameworks: [],
    guardrails: ["Numbers come from connected systems with sources; nothing estimated", "Board packs are drafts for the founder"],
    starterTasks: ["Send me a morning briefing at 8 am", "Build the weekly business report every Monday", "Draft this quarter's board update", "Summarise yesterday's standups across teams"],
    knowledge: ["Company OKRs", "Board pack template"],
    policyRules: [],
    employees: [
      ["Founder's Morning Briefing", "🌅", "Summarises calendar, approvals waiting, key metrics and anything on fire.", ["gcal", "slack", "hubspot"], "scheduled"],
      ["Weekly Business Report", "📈", "Pulls sales, marketing and finance numbers into a PDF with an executive summary.", ["hubspot", "metaads", "tally"], "scheduled"],
      ["Board Pack Drafter", "🗂️", "Drafts the quarterly board update from metrics, OKRs and highlights.", ["gdrive", "gsheets"], "document"],
    ],
  }),
];
