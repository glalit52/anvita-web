"use client";
import { useApp } from "./store";
import type { Role } from "./types";

/**
 * The API's role model (services/rbac.ts in the API): the minimum role for each permission. The
 * API is the authority; the UI uses this only to hide actions the API would refuse.
 */
const RANK: Record<Role, number> = { viewer: 0, member: 1, builder: 2, admin: 3, owner: 4 };

export const PERMISSIONS = {
  "workspace:read": "viewer",
  "chat:write": "member",
  "approvals:decide": "member",
  "inbox:write": "member",
  "knowledge:write": "builder",
  "memory:write": "member",
  "workers:write": "builder",
  "workers:run": "member",
  "connections:write": "builder",
  "members:manage": "admin",
  "policies:manage": "admin",
  "developers:manage": "admin",
  "audit:read": "admin",
  "billing:manage": "admin",
  "workspace:manage": "admin",
} as const satisfies Record<string, Role>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: string | undefined, perm: Permission) {
  return !!role && role in RANK && RANK[role as Role] >= RANK[PERMISSIONS[perm]];
}

/** Whether the signed-in person may do `perm` in this workspace (false until the workspace has loaded, and in support sessions). */
export function useCan(perm: Permission) {
  return useApp((s) => can(s.workspaceInfo.role, perm));
}
