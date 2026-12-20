"use client";
/**
 * Scheduled tasks: a prompt Medha runs on a repeating schedule (Viktor's "scheduled tasks"), plus
 * read-only views of Worker schedules and Job check-ins so all recurring work is in one place.
 * Demo: stored in this browser. Live: needs the backend (docs/backend-requests.md §12).
 */
import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isLive } from "./api";

export type Repeat = "daily" | "weekdays" | "weekly" | "monthly";
export interface Schedule {
  id: string;
  prompt: string;
  repeat: Repeat;
  /** 0 = Sunday … 6 = Saturday (weekly only). */
  weekday: number;
  /** Day of month 1–28 (monthly only). */
  monthday: number;
  time: string; // "HH:MM", workspace time (IST)
  deliver: "web" | "slack" | "whatsapp" | "email";
  enabled: boolean;
  createdBy: string;
  lastRun?: string; // ISO
  lastThreadId?: string;
  runs: number;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const id = () => `sch_${Math.random().toString(36).slice(2, 9)}`;

export function repeatLabel(s: Pick<Schedule, "repeat" | "weekday" | "monthday" | "time">) {
  const t = s.time;
  if (s.repeat === "daily") return `Every day at ${t}`;
  if (s.repeat === "weekdays") return `Weekdays at ${t}`;
  if (s.repeat === "weekly") return `Every ${DAYS[s.weekday]} at ${t}`;
  return `Monthly on the ${ordinal(s.monthday)} at ${t}`;
}

function ordinal(n: number) {
  const v = n % 100;
  return n + (["th", "st", "nd", "rd"][(v - 20) % 10] ?? ["th", "st", "nd", "rd"][v] ?? "th");
}

/** Next run after `from` (local time). */
export function nextRun(s: Pick<Schedule, "repeat" | "weekday" | "monthday" | "time">, from = new Date()): Date {
  const [h, m] = s.time.split(":").map(Number);
  for (let i = 0; i < 400; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    d.setHours(h, m, 0, 0);
    if (d <= from) continue;
    const wd = d.getDay();
    if (s.repeat === "daily") return d;
    if (s.repeat === "weekdays" && wd >= 1 && wd <= 5) return d;
    if (s.repeat === "weekly" && wd === s.weekday) return d;
    if (s.repeat === "monthly" && d.getDate() === s.monthday) return d;
  }
  return from;
}

/** Best-effort read of a Worker's trigger text ("Mondays 09:00 IST", "Daily 08:30") as a schedule. */
export function parseTrigger(trigger: string): Pick<Schedule, "repeat" | "weekday" | "monthday" | "time"> | null {
  const t = trigger.toLowerCase();
  const time = t.match(/(\d{1,2}):(\d{2})/);
  const hhmm = time ? `${time[1].padStart(2, "0")}:${time[2]}` : "09:00";
  const day = DAYS.findIndex((d) => t.includes(d.toLowerCase().slice(0, 3)));
  if (/weekday/.test(t)) return { repeat: "weekdays", weekday: 1, monthday: 1, time: hhmm };
  if (day >= 0) return { repeat: "weekly", weekday: day, monthday: 1, time: hhmm };
  if (/daily|every day|each day/.test(t)) return { repeat: "daily", weekday: 1, monthday: 1, time: hhmm };
  const md = t.match(/(\d{1,2})(st|nd|rd|th)/);
  if (/month/.test(t)) return { repeat: "monthly", weekday: 1, monthday: md ? Math.min(28, Number(md[1])) : 1, time: hhmm };
  return null;
}

interface SchedulesState {
  schedules: Schedule[];
  add: (s: Omit<Schedule, "id" | "runs" | "enabled">) => string;
  update: (id: string, patch: Partial<Schedule>) => void;
  remove: (id: string) => void;
  markRun: (id: string, threadId: string) => void;
  reset: () => void;
}

const seed = (): Schedule[] => [
  { id: "sch_cash", prompt: "Summarise yesterday's sales, cash in bank and overdue receivables. Flag anything unusual.", repeat: "weekdays", weekday: 1, monthday: 1, time: "08:30", deliver: "whatsapp", enabled: true, createdBy: "Priya Sharma", runs: 42, lastRun: new Date(Date.now() - 864e5).toISOString() },
  { id: "sch_gst", prompt: "Check GSTR-2B against our purchase register and list mismatches to chase with suppliers.", repeat: "monthly", weekday: 1, monthday: 14, time: "10:00", deliver: "email", enabled: true, createdBy: "Anita Rao", runs: 5 },
  { id: "sch_comp", prompt: "Scan competitor prices for our top 20 SKUs on Amazon and Flipkart and tell me what changed.", repeat: "weekly", weekday: 5, monthday: 1, time: "17:00", deliver: "slack", enabled: false, createdBy: "Rahul Verma", runs: 11 },
];

export const useSchedules = create<SchedulesState>()(
  persist(
    (set) => ({
      schedules: seed(),
      add: (s) => {
        const nid = id();
        set((st) => ({ schedules: [{ ...s, id: nid, runs: 0, enabled: true }, ...st.schedules] }));
        return nid;
      },
      update: (sid, patch) => set((st) => ({ schedules: st.schedules.map((x) => (x.id === sid ? { ...x, ...patch } : x)) })),
      remove: (sid) => set((st) => ({ schedules: st.schedules.filter((x) => x.id !== sid) })),
      markRun: (sid, threadId) => set((st) => ({ schedules: st.schedules.map((x) => (x.id === sid ? { ...x, runs: x.runs + 1, lastRun: new Date().toISOString(), lastThreadId: threadId } : x)) })),
      reset: () => set({ schedules: seed() }),
    }),
    { name: "anvita-schedules-v1", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useSchedulesHydration() {
  useEffect(() => {
    if (!isLive()) void useSchedules.persist.rehydrate();
  }, []);
}
