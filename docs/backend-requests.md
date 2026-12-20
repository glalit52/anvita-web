# Backend requests from the client web app

Features the web app (`anvita-web`) now has, which work in demo mode and need these endpoints in the client
backend (`anvita-api`) to work in live mode. Paths are relative to the API base (`NEXT_PUBLIC_API_URL`), with the
usual bearer token and `X-Workspace-Id` header. Until an endpoint exists, the UI shows a clear "needs the backend"
state instead of pretending.

## 1. Jobs — long-running goals (Viktor "Jobs" parity)

A Job is a goal Medha works on for days or weeks with a deadline, a credit budget and limits. Medha plans
milestones, checks in on a cadence through a channel, and pauses for a person before anything the limits reserve.

```ts
Job = {
  id, title, goal, createdAt, deadline,          // ISO strings
  budget, spent,                                  // credits
  status: "running" | "paused" | "needs_input" | "done" | "cancelled",
  cadence: "daily" | "every_2_days" | "weekly",
  channel: "slack" | "email" | "whatsapp",
  limits: { askBeforeSpending, askBeforeExternal, askBeforeIrreversible },   // booleans
  milestones: [{ id, title, done }],
  updates: [{ id, at, kind: "start" | "checkin" | "milestone" | "decision" | "answer" | "system", text, options?: string[], answered?: string, credits?: number }],
  apps: string[]
}
```

| Method & path | Body | Notes |
|---|---|---|
| `GET /jobs` | — | `{ data: Job[] }`, newest first |
| `POST /jobs` | `{ goal, deadline, budget, cadence, channel, limits }` | server drafts the plan (milestones) and posts the `start` update |
| `GET /jobs/{id}` | — | `Job` |
| `PATCH /jobs/{id}` | any of `{ status: "paused" \| "running" \| "cancelled", budget, deadline, cadence, channel, limits }` | budget may only go up; audit-logged |
| `POST /jobs/{id}/updates` | `{ text }` | a person's guidance; Medha takes it into account |
| `POST /jobs/{id}/decisions/{updateId}` | `{ choice }` | answers a `decision` update; resumes the Job |
| `POST /jobs/{id}/check-in` | — | asks Medha for an update now |
| `DELETE /jobs/{id}` | — | only finished or cancelled Jobs |

Server rules: stop and set `needs_input` when `spent` reaches `budget`, when the deadline passes, or before any
action the limits reserve (on top of workspace approval policies). Check-ins go out on the chosen channel.

## 2. Integration kill switch

| Method & path | Body | Notes |
|---|---|---|
| `POST /connections/pause-all` | `{ reason }` | ≥admin. Immediately stops every Worker/agent tool call to connected apps, workspace-wide. Audit-logged. |
| `POST /connections/resume-all` | — | ≥admin. Audit-logged. |
| `GET /workspace` | — | add `integrationsPaused: { since, by, reason } \| null` so every client sees the banner |

The web app only shows the switch as engaged after `pause-all` succeeds.

## 3. Credential health

Add to each connection in `GET /connections`: `rotatedAt` (ISO, last connect or rotation) and `expiresAt`
(if the provider has one). The UI flags credentials older than 90 days and offers "Rotate" (reconnect).

## 4. Cost of each task

The per-answer receipt sums `credits` on each step and the plan's `actual`. In live mode please include, on run
steps streamed and stored with messages, `credits` per step (tool calls, code, model calls) so the receipt adds
up to what was billed.

## 5. Marketplace pack details

`GET /packs` items may add these optional fields (the UI shows them when present):
`department`, `frameworks: string[]`, `guardrails: string[]`, `starterTasks: string[]`,
`policyRules: [{ name, appliesTo, condition, effect, approvers? }]`.

## 6. Compliance centre (DPDP Act 2023, CERT-In)

Every write here is audit-logged.

- `GET` and `PATCH /compliance/config`: the workspace's DPO contact, grievance officer and retention defaults.
- `GET` and `POST /compliance/notices`: consent notices. Publishing creates a new version and supersedes the old one.
- `GET` and `POST /compliance/requests`, and `PATCH /compliance/requests/{id}`: data-principal requests. The PATCH can verify, assign, fulfil or reject a request.
- `GET` and `POST /compliance/breaches`, and `PATCH /compliance/breaches/{id}`. The PATCH records:
  - the assessment
  - the CERT-In report (due within 6 hours)
  - notice to the Data Protection Board and to affected people
  - the detailed report
  - closure
- `GET /compliance/controls` and `POST /compliance/controls/{id}/evidence/{evidenceId}/collect`: control evidence.

## 7. Medha's email address

Each workspace gets `medha@<workspace-slug>.anvita.ai`. People email, forward or CC it, and Medha takes the message as a task.

- Inbound mail creates a thread with `channel: "email"`, `channelLabel: "Email · CC'd by <sender>"`, and runs Medha on it. Attachments become files.
- `GET /medha-email` → `{ address, enabled, companyOnly, replyExternalNeedsApproval, allowed: string[] }`
- `PATCH /medha-email` takes any of those fields except `address`. Owner/admin only.
- `POST /medha-email/test` → `{ threadId }`: sends a sample email to Medha and returns the thread it created.
- Rules the server must enforce:
  - With `companyOnly`, ignore senders outside the workspace's verified domains and the `allowed` list.
  - With `replyExternalNeedsApproval`, any reply to an outside address is an approval, not a send.

## 8. Model choice per message

- `POST /threads/{id}/messages` accepts `model: "auto" | "fast" | "balanced" | "precise"`. Missing means `auto`.
- The server maps each tier to a real model, and may still route individual steps (for example, use a fast model for lookups under `auto`).
- The `plan` block gains `model?: string` (the tier label that ran). Its `estimate` should reflect the tier's cost. The UI shows 0.5× for Fast, 1× for Balanced and Auto, and 2.2× for Precise; the server's real ratios win.

## 9. Admin review for new MCP servers and imported APIs

- Workspace setting `integrations.mcpReview: boolean`, default `true`. Owner/admin only.
- When it's on, `POST /mcp-servers` and `/custom-apis` return `review: "pending"` and `requestedBy`. The server must not expose a pending or rejected server's tools to Medha or Workers.
- `POST /mcp-servers/{id}/review` with body `{ decision: "approved" | "rejected", note? }` is owner/admin only. It sets `review` and `reviewedBy`, and writes `mcp.server.approved` / `mcp.server.rejected` to the audit log.
- Notify owners and admins when a request is waiting.

## 10. Worker business value (ROI)

The UI calculates value from the Worker stats it already has: `hoursSaved30d × hourly cost + resolved runs × value per outcome`, against `runs30d × avgCredits × ₹0.045`. For this to work across devices and in reports, the backend needs to store:

- `PATCH /workers/{id}` accepts `roi: { hourlyCost: number, valuePerOutcome: number }` (INR).
- Return `roi` on `GET /workers/{id}`.
- Optional: `/analytics` totals value created per Worker, using the same formula.

## 11. Credit limits per person

- Workspace setting `memberLimits: { defaultLimit: number, overrides: { [userId]: number }, action: "ask" | "stop" }`. `0` means no limit. Owner/admin only: `GET` / `PATCH /billing/member-limits`.
- `GET /billing/usage/members?month=YYYY-MM` returns `[{ userId, name, role, used }]`.
- Enforcement, which the server must do: when a person's usage this month reaches their limit, refuse new tasks they start with `{ code: "member_limit_reached", used, limit, action }`. Scheduled Workers are not affected.
  - With `action: "ask"`, create an approval or notification for owners and admins ("raise limit for X"), and write `billing.limit_raise_requested` to the audit log.

## 12. Scheduled tasks

A prompt Medha runs on a schedule, separate from Workers.

- `GET` / `POST /schedules`, and `PATCH` / `DELETE /schedules/{id}`.
  - Body: `{ prompt, repeat: "daily" | "weekdays" | "weekly" | "monthly", weekday (0–6), monthday (1–28), time: "HH:MM" (workspace time zone), deliver: "web" | "slack" | "whatsapp" | "email", enabled }`.
  - The response adds `id, createdBy, runs, lastRun, lastThreadId, nextRun`.
- `POST /schedules/{id}/run` returns `{ threadId }` and runs the task now.
- Each run creates a thread (for `web`) or posts the result to the chosen channel. Runs follow the same policies, approvals and limits as chat.
- Audit events: `schedule.created`, `.paused`, `.resumed`, `.deleted`, `.run_now`.

## 13. More than one account per app

- `POST /connections/{appId}/accounts` starts OAuth for an extra account and returns `{ authUrl }`. The callback adds `{ id, account, connectedBy, connectedAt }`.
- `GET /connections` adds `accounts: [...]` and `defaultAccountId` to each connection.
- `PATCH /connections/{appId}` with `{ defaultAccountId }`, and `DELETE /connections/{appId}/accounts/{id}`.
- The agent uses the default account unless the user names another one (for example "from accounts@"). App tool steps record which account they used.
