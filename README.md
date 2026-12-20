# Anvita — web app

**Anvita** is the product. **Medha** is the AI coworker inside it: people ask Medha to do work in chat
(like Viktor), and turn what works into governed, reusable AI Workers (like Ema).

This repository is the **client web app**: what customers use, including each client's own admin settings.

## The four codebases

Each codebase lives in its own repository and is developed in its own chat/session.

| Repository | What it is | Who uses it |
|---|---|---|
| **`anvita-web`** (this repo, `glalit52/anvita-web`) | Client web app: Medha chat, AI Workers, Studio, approvals, inbox, integrations, knowledge, analytics, marketplace, and the client admin area (Settings: members, roles, security, policies, billing, API keys, audit, support access) | Client end users and client admins |
| **`anvita-api`** (`glalit52/anvita-api`) | Client backend the web app talks to in live mode | — |
| **`anvita-console`** (`glalit52/glalit52-anvita-console`) | Super-admin console for the Anvita team: clients, plans, usage, users, staff, health, announcements, support sessions, platform audit | Anvita staff only |
| **`anvita-console-api`** (`glalit52/glalit52-anvita-console-api`) | Backend for the super-admin console | — |

Rule of thumb: anything a **client** sees or configures belongs in `anvita-web` / `anvita-api`;
anything only **Anvita staff** see belongs in `anvita-console` / `anvita-console-api`.

Staff support sessions: the console opens `<web app>/home#support_token=…&workspace=…&name=…&expires=…`.
The web app starts a read-only session from that link and removes the token from the address bar. Set
`NEXT_PUBLIC_CONSOLE_URL` on the web app so "End support session" returns staff to the console.

## Apps
- [`apps/web`](apps/web) — Next.js client app. Runs on a local demo store, or on real data against the
  client backend when `NEXT_PUBLIC_API_URL` is set.

## Docs
- [Product & architecture spec](docs/anvita-ai-product-spec.md)
- [User journeys](docs/user-journeys.md)
- [Technical architecture](docs/technical-architecture.md)
- [Viktor teardown](docs/research/viktor.md) · [Ema teardown](docs/research/ema.md) · [December 2026 parity refresh](docs/research/feature-parity-2026-12.md)
