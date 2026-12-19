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
