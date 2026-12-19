"use client";
import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isLive } from "./api";

/**
 * Jobs: a goal Medha works on over days or weeks, with a deadline, a credit budget and limits.
 * Medha plans milestones, checks in on a cadence, and stops to ask before anything the limits reserve for people.
 *
 * Demo mode keeps jobs in the browser. Live mode needs the backend endpoints listed in docs/backend-requests.md.
 */

export type JobStatus = "running" | "paused" | "needs_input" | "done" | "cancelled";
export type Cadence = "daily" | "every_2_days" | "weekly";

export interface JobLimits {
  askBeforeSpending: boolean;
  askBeforeExternal: boolean;
  askBeforeIrreversible: boolean;
}

export interface JobUpdate {
  id: string;
  at: string; // ISO
  kind: "start" | "checkin" | "milestone" | "decision" | "answer" | "system";
  text: string;
  options?: string[];
  answered?: string;
  credits?: number;
}

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Job {
  id: string;
  title: string;
  goal: string;
  createdAt: string;
  deadline: string; // ISO date
  budget: number; // credits
  spent: number;
  status: JobStatus;
  cadence: Cadence;
  channel: "slack" | "email" | "whatsapp";
  limits: JobLimits;
  milestones: Milestone[];
  updates: JobUpdate[];
  apps: string[];
}

const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 9)}`;
const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000).toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString();

/** A plan Medha proposes from the goal's wording. */
export function planFor(goal: string): string[] {
  const g = goal.toLowerCase();
  if (/lead|prospect|pipeline|outreach|customers?/.test(g))
    return ["Define the ideal customer profile and sources", "Research and enrich the first 25 companies", "Score fit and pick the best prospects", "Draft personalised first emails for approval", "Send approved emails and track replies", "Hand warm replies to the deal owner"];
  if (/gst|tax|vendor|reconcil|books|audit|invoice/.test(g))
    return ["Export the purchase register and vendor master", "Validate GSTINs and find duplicates", "Reconcile with GSTR-2B and list mismatches", "Draft vendor follow-ups for approval", "Fix approved master-data changes", "Summarise ITC recovered and open items"];
  if (/launch|support|whatsapp|channel|language/.test(g))
    return ["Collect FAQs, policies and order data access", "Draft answers and test them on past tickets", "Set up the channel and handoff rules", "Run a limited pilot with the team", "Go live and watch the first week", "Report containment and CSAT"];
  if (/hire|recruit|candidate|role/.test(g))
    return ["Agree the job description and must-haves", "Source and screen candidates", "Run pre-screens and shortlist", "Schedule interviews with the panel", "Collect feedback and recommend"];
  return ["Break the goal into a plan and confirm it", "Gather data and context from connected apps", "Do the main work in steps, checking in as agreed", "Review results against the goal", "Deliver a final report with next steps"];
}

export function newJob(input: { goal: string; deadline: string; budget: number; cadence: Cadence; channel: Job["channel"]; limits: JobLimits; apps?: string[] }): Job {
  const title = input.goal.split(/[.\n]/)[0].slice(0, 80);
  const plan = planFor(input.goal);
  return {
    id: uid("job-"),
    title,
    goal: input.goal,
    createdAt: new Date().toISOString(),
    deadline: input.deadline,
    budget: input.budget,
    spent: 120,
    status: "running",
    cadence: input.cadence,
    channel: input.channel,
    limits: input.limits,
    apps: input.apps ?? [],
    milestones: plan.map((t) => ({ id: uid("m"), title: t, done: false })),
    updates: [
      { id: uid("u"), at: new Date().toISOString(), kind: "start", credits: 120, text: `Started. Here's my plan (${plan.length} milestones). I'll check in ${cadenceLabel(input.cadence).toLowerCase()} on ${channelLabel(input.channel)}, and I'll stop to ask before ${limitsSentence(input.limits)}.` },
    ],
  };
}

export const cadenceLabel = (c: Cadence) => ({ daily: "Daily", every_2_days: "Every 2 days", weekly: "Weekly" })[c];
export const channelLabel = (c: Job["channel"]) => ({ slack: "Slack", email: "email", whatsapp: "WhatsApp" })[c];
export function limitsSentence(l: JobLimits) {
  const parts = [l.askBeforeSpending && "spending money", l.askBeforeExternal && "messaging anyone outside the company", l.askBeforeIrreversible && "anything irreversible"].filter(Boolean) as string[];
  return parts.length ? parts.join(", ") : "nothing (full autonomy within the budget)";
}

const seedJobs = (): Job[] => [
  {
    id: "job-diwali-leads",
    title: "50 qualified corporate-gifting leads before Diwali",
    goal: "Find 50 qualified corporate-gifting leads (companies with 200+ employees in Mumbai, Bengaluru and Pune) and get 10 discovery calls booked before 30 October.",
    createdAt: hoursAgo(96),
    deadline: daysFromNow(9),
    budget: 40000,
    spent: 18650,
    status: "needs_input",
    cadence: "daily",
    channel: "slack",
    apps: ["hubspot", "web", "gmail", "gcal"],
    limits: { askBeforeSpending: true, askBeforeExternal: true, askBeforeIrreversible: true },
    milestones: [
      { id: "m1", title: "Define the ideal customer profile and sources", done: true },
      { id: "m2", title: "Research and enrich the first 25 companies", done: true },
      { id: "m3", title: "Score fit and pick the best prospects", done: true },
      { id: "m4", title: "Draft personalised first emails for approval", done: false },
      { id: "m5", title: "Send approved emails and track replies", done: false },
      { id: "m6", title: "Hand warm replies to the deal owner", done: false },
    ],
    updates: [
      { id: "u1", at: hoursAgo(96), kind: "start", credits: 120, text: "Started. Plan: ICP → research 25 companies a day → score → draft emails for your approval → send → hand warm replies to Aman. I'll check in daily on Slack." },
      { id: "u2", at: hoursAgo(72), kind: "milestone", credits: 6200, text: "ICP agreed with Aman: HR or admin heads at 200+ employee companies, previous gifting spend signals. Researched 31 companies; 22 look like a strong fit." },
      { id: "u3", at: hoursAgo(48), kind: "checkin", credits: 7400, text: "Researched 38 more. 47 strong-fit prospects so far with named contacts; 9 already use a competitor (listed in the sheet)." },
      { id: "u4", at: hoursAgo(20), kind: "milestone", credits: 4930, text: "Scored and ranked 52 prospects. Top 20 have budget signals from last year's Diwali posts." },
      { id: "u5", at: hoursAgo(2), kind: "decision", text: "Ready to draft first emails. Which offer should I lead with?", options: ["Early-bird 10% off before 15 Oct", "Free custom branding on 100+ hampers", "Let me write the offer"] },
    ],
  },
  {
    id: "job-vendor-cleanup",
    title: "Clean vendor master and GST data before year-end",
    goal: "Clean up the vendor master and GST data before the year-end close: fix GSTINs, merge duplicates, reconcile ITC with GSTR-2B and chase vendors with missing invoices.",
    createdAt: hoursAgo(150),
    deadline: daysFromNow(21),
    budget: 25000,
    spent: 9100,
    status: "running",
    cadence: "every_2_days",
    channel: "email",
    apps: ["tally", "gmail", "gdrive"],
    limits: { askBeforeSpending: true, askBeforeExternal: true, askBeforeIrreversible: true },
    milestones: [
      { id: "m1", title: "Export the purchase register and vendor master", done: true },
      { id: "m2", title: "Validate GSTINs and find duplicates", done: true },
      { id: "m3", title: "Reconcile with GSTR-2B and list mismatches", done: false },
      { id: "m4", title: "Draft vendor follow-ups for approval", done: false },
      { id: "m5", title: "Fix approved master-data changes", done: false },
      { id: "m6", title: "Summarise ITC recovered and open items", done: false },
    ],
    updates: [
      { id: "u1", at: hoursAgo(150), kind: "start", credits: 120, text: "Started. I'll work from Tally exports and the GSTR-2B files in Drive, and email you every two days." },
      { id: "u2", at: hoursAgo(100), kind: "milestone", credits: 3800, text: "412 vendors exported. 9 invalid GSTINs (checksum) and 14 likely duplicates found — list attached for review." },
      { id: "u3", at: hoursAgo(30), kind: "checkin", credits: 5180, text: "Matching April–September invoices with 2B. So far 61 mismatches worth ₹4.8L ITC, mostly vendors who haven't filed." },
    ],
  },
  {
    id: "job-tamil-support",
    title: "Launch WhatsApp support in Tamil",
    goal: "Launch customer support on WhatsApp in Tamil for Chennai and Coimbatore customers with handoff to the support team.",
    createdAt: hoursAgo(24 * 20),
    deadline: daysFromNow(-3),
    budget: 15000,
    spent: 12880,
    status: "done",
    cadence: "weekly",
    channel: "slack",
    apps: ["whatsapp", "shopify", "zendesk"],
    limits: { askBeforeSpending: true, askBeforeExternal: true, askBeforeIrreversible: true },
    milestones: planFor("launch support whatsapp language").map((t) => ({ id: uid("m"), title: t, done: true })),
    updates: [
      { id: "u1", at: hoursAgo(24 * 20), kind: "start", credits: 120, text: "Started with your FAQs, return policy and Shopify order access." },
      { id: "u2", at: hoursAgo(24 * 6), kind: "milestone", credits: 8200, text: "Pilot done with 120 conversations: 84% resolved without a person, CSAT 4.6/5." },
      { id: "u3", at: hoursAgo(24 * 3), kind: "checkin", credits: 4560, text: "Done. Live for all Tamil Nadu customers since Monday. Final report attached; Customer Support Worker now handles Tamil." },
    ],
  },
];

interface JobsState {
  jobs: Job[];
  add: (j: Job) => void;
  update: (id: string, patch: Partial<Job>) => void;
  remove: (id: string) => void;
  /** Medha posts its next check-in (demo). */
  advance: (id: string) => void;
  answer: (id: string, updateId: string, choice: string) => void;
  reset: () => void;
}

export const useJobs = create<JobsState>()(
  persist(
    (set, get) => ({
      jobs: seedJobs(),
      reset: () => set({ jobs: seedJobs() }),
      add: (j) => set((s) => ({ jobs: [j, ...s.jobs] })),
      update: (id, patch) => set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),
      remove: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
      advance: (id) => {
        const j = get().jobs.find((x) => x.id === id);
        if (!j || j.status !== "running") return;
        const next = j.milestones.find((m) => !m.done);
        const credits = Math.min(Math.max(0, j.budget - j.spent), 1500 + Math.round(Math.random() * 2500));
        const now = new Date().toISOString();
        if (!next) {
          set((s) => ({ jobs: s.jobs.map((x) => (x.id === id ? { ...x, status: "done", updates: [...x.updates, { id: uid("u"), at: now, kind: "checkin", text: "All milestones are done. Final report is ready — the goal is met.", credits: 300 }], spent: x.spent + 300 } : x)) }));
          return;
        }
        const needsDecision = /approval|draft|send|fix approved|go live/i.test(next.title);
        const update: JobUpdate = needsDecision
          ? { id: uid("u"), at: now, kind: "decision", credits, text: `“${next.title}” is ready for you. This step involves ${/send|go live/i.test(next.title) ? "messaging people outside the company" : "changes I need you to approve"}, so I've paused. How should I proceed?`, options: ["Approve and continue", "Show me the drafts first", "Skip this step"] }
          : { id: uid("u"), at: now, kind: "milestone", credits, text: `Finished “${next.title}”. ${j.milestones.filter((m) => !m.done).length - 1} milestones left.` };
        set((s) => ({
          jobs: s.jobs.map((x) =>
            x.id === id
              ? {
                  ...x,
                  spent: x.spent + credits,
                  status: needsDecision ? "needs_input" : x.status,
                  milestones: needsDecision ? x.milestones : x.milestones.map((m) => (m.id === next.id ? { ...m, done: true } : m)),
                  updates: [...x.updates, update],
                }
              : x,
          ),
        }));
      },
      answer: (id, updateId, choice) => {
        const now = new Date().toISOString();
        set((s) => ({
          jobs: s.jobs.map((x) => {
            if (x.id !== id) return x;
            const skip = /skip/i.test(choice);
            const proceed = /approve|continue|lead with|early|free|offer/i.test(choice) || skip;
            const next = x.milestones.find((m) => !m.done);
            return {
              ...x,
              status: proceed ? "running" : "needs_input",
              milestones: proceed && next ? x.milestones.map((m) => (m.id === next.id ? { ...m, done: true } : m)) : x.milestones,
              updates: [
                ...x.updates.map((u) => (u.id === updateId ? { ...u, answered: choice } : u)),
                { id: uid("u"), at: now, kind: "answer", text: proceed ? `Got it — “${choice}”. ${skip ? "Skipping that step." : "Continuing."}` : `Got it — I'll share what I have before going further.` },
              ],
            };
          }),
        }));
      },
    }),
    { name: "anvita-jobs-v1", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

/** Load saved jobs after mount (keeps server and first client render identical). */
export function useJobsHydration() {
  useEffect(() => {
    if (!isLive()) void useJobs.persist.rehydrate();
  }, []);
}

export function progress(j: Job) {
  const done = j.milestones.filter((m) => m.done).length;
  return { done, total: j.milestones.length, pct: j.milestones.length ? Math.round((done / j.milestones.length) * 100) : 0 };
}

export function daysLeft(j: Job) {
  return Math.ceil((new Date(j.deadline).getTime() - Date.now()) / 86400000);
}
