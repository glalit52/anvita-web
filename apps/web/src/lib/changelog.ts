/** In-app release notes, newest first. `id` must be unique and stable: the sidebar dot compares it to what the user last saw. */
export interface ChangelogEntry {
  id: string;
  date: string; // ISO date
  tag: "New" | "Improved" | "Security" | "Fixed";
  title: string;
  body: string;
  href?: string;
  cta?: string;
}

export const CHANGELOG: ChangelogEntry[] = [
  { id: "2026-12-20-schedules", date: "2026-12-20", tag: "New", title: "Schedules: everything Medha does on a timer", body: "Ask Medha to run a prompt every weekday, week or month and send the result to Anvita, Slack, WhatsApp or email. Workers on a schedule and Job check-ins show up in the same 7-day view.", href: "/schedules", cta: "Open Schedules" },
  { id: "2026-12-20-files", date: "2026-12-20", tag: "New", title: "Files: every report in one place", body: "Every PDF, spreadsheet, chart and dashboard from your conversations, searchable and filterable, with a link back to the chat it came from.", href: "/files", cta: "Open Files" },
  { id: "2026-12-20-limits", date: "2026-12-20", tag: "New", title: "Credit limits for each person", body: "Set a monthly credit limit for everyone, or per person. When someone reaches it, Medha asks an admin or stops until next month — your choice.", href: "/settings/billing", cta: "Set limits" },
  { id: "2026-12-20-accounts", date: "2026-12-20", tag: "Improved", title: "Connect more than one account per app", body: "Connect sales@ and accounts@ to the same app and pick the default. Tell Medha which to use, e.g. “send it from accounts@”.", href: "/integrations", cta: "Open Integrations" },
  { id: "2026-12-19-compliance", date: "2026-12-19", tag: "New", title: "Compliance centre for the DPDP Act and CERT-In", body: "Versioned consent notices in English, Hindi and Marathi, a data-principal request tracker with SLAs, a breach register with CERT-In 6-hour and Board 72-hour countdowns, and SOC 2 / ISO 27001 evidence in one place.", href: "/settings/compliance", cta: "Open Compliance" },
  { id: "2026-12-19-mcp-review", date: "2026-12-19", tag: "Security", title: "Admins review new MCP servers", body: "When someone adds an MCP server or imports an API, its tools stay off until an owner or admin approves it. Turn it on or off under Integrations → Integration security.", href: "/integrations", cta: "Open Integrations" },
  { id: "2026-12-19-roi", date: "2026-12-19", tag: "New", title: "See what each Worker is worth in ₹", body: "Every Worker's Overview now shows the value it created against its credit cost. Set your hourly staff cost and a value per resolved outcome to get its return.", href: "/workers", cta: "Open AI Workers" },
  { id: "2026-12-19-models", date: "2026-12-19", tag: "New", title: "Choose the model for a task", body: "Pick Auto, Fast, Balanced or Precise in the composer. The plan shows which one ran and how it changed the credit estimate.", href: "/chat", cta: "Ask Medha" },
  { id: "2026-12-18-email", date: "2026-12-18", tag: "New", title: "Email Medha, or CC her", body: "Your workspace has its own Medha address. Forward a thread or CC Medha and she picks it up as a task, with replies to outside people held for approval.", href: "/settings/channels", cta: "Set up Medha's email" },
  { id: "2026-12-18-jobs", date: "2026-12-18", tag: "New", title: "Jobs: give Medha a goal, a deadline and a budget", body: "Medha plans the milestones, checks in on your schedule and asks only when she needs a decision. Spending stops at the budget you set.", href: "/jobs", cta: "Open Jobs" },
  { id: "2026-12-18-killswitch", date: "2026-12-18", tag: "Security", title: "One-click kill switch for integrations", body: "Pause every connected app at once if a credential leaks. Credentials older than 90 days are flagged for rotation.", href: "/integrations", cta: "Review integration security" },
  { id: "2026-12-18-receipts", date: "2026-12-18", tag: "Improved", title: "Credit receipt on every answer", body: "Click the coin under any reply to see what each step cost, in credits and rupees.", href: "/chat", cta: "Try it" },
  { id: "2026-12-17-marketplace", date: "2026-12-17", tag: "New", title: "12 department packs in the Marketplace", body: "Security, compliance, tax, finance, audit, HR, healthcare, sales, marketing, IT support, legal ops and leadership — each installs Workers, policies and knowledge in one click.", href: "/marketplace", cta: "Browse packs" },
];

export const LATEST_CHANGE = CHANGELOG[0].id;
