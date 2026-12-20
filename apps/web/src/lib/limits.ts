/** Per-person monthly credit limits (demo: stored in settings; live: needs the backend, see docs/backend-requests.md §11). */
import { useApp } from "@/lib/store";
import type { Member } from "@/lib/types";

export type LimitAction = "ask" | "stop";
export interface MemberLimits {
  /** Default monthly limit for everyone (credits). 0 = no limit. */
  defaultLimit: number;
  /** Overrides by member id. */
  overrides: Record<string, number>;
  action: LimitAction;
}

export const NO_LIMITS: MemberLimits = { defaultLimit: 0, overrides: {}, action: "ask" };

export function readLimits(raw: unknown): MemberLimits {
  try {
    const v = typeof raw === "string" ? (JSON.parse(raw) as Partial<MemberLimits>) : null;
    return { ...NO_LIMITS, ...(v ?? {}), overrides: { ...(v?.overrides ?? {}) } };
  } catch {
    return NO_LIMITS;
  }
}

export function limitFor(l: MemberLimits, memberId: string) {
  return l.overrides[memberId] ?? l.defaultLimit;
}

/** Demo usage this month: a stable share of workspace usage per member, plus what this browser spent. */
export function demoUsage(m: Member, index: number) {
  if (m.status !== "active") return 0;
  const seed = [...m.email].reduce((a, c) => a + c.charCodeAt(0), 0);
  const base = [18400, 9600, 31200, 4200, 12800, 2600, 7400][index % 7] ?? 5000;
  return base + (seed % 900);
}

/** The signed-in member's limit status, for the run simulator. */
export function myLimitStatus(extraSpent = 0): { over: boolean; used: number; limit: number; action: LimitAction } {
  const s = useApp.getState();
  const l = readLimits(s.settings["billing.memberLimits"]);
  const idx = s.members.findIndex((m) => m.email === s.profile.email || m.name === s.profile.name);
  const me = idx >= 0 ? s.members[idx] : undefined;
  if (!me) return { over: false, used: 0, limit: 0, action: l.action };
  const limit = limitFor(l, me.id);
  const used = demoUsage(me, idx) + Number(s.settings["billing.mySpent"] ?? 0) + extraSpent;
  return { over: limit > 0 && used >= limit, used, limit, action: l.action };
}
