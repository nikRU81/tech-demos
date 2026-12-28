# PLAN — treasury-nod-approval-team

## Goal

Single-user treasury control workstation for industrial group «Севермаш» with three task-scoped Nod agents, shared policy memory, mandatory approval gate, and live 13-week cash-flow forecast.

## Single-user MVP scope

**In**

- Deterministic in-browser engine for three agents with step traces
- Shared policy memory (toggle, quick-add chips, custom rules) with immediate full re-evaluation
- Payment queue (12–15 synthetic invoices) with Approve / Hold / Shift (W1–W13)
- Per-payment 3-agent inspection panel, filters, audit log, CSV export of approved
- Recharts 13-week DDS with cash-gap highlighting and buffer line

**Out**

- Backend, auth, real bank/ERP integration, multi-user roles
- LLM or external APIs; persistence beyond session state
- Mobile layout, i18n beyond Russian UI copy

## Vertical-slice tasks

1. **Domain core** — types for plants, invoices, rules, agent verdicts, payment decisions; synthetic seed data with edge cases
2. **Policy engine** — parse active rules; unit tests for rule matching
3. **Agent: сверка первички** — duplicate, price variance, act/delivery, vendor compliance traces
4. **Agent: лимиты и 13-недельный прогноз** — budget articles per plant; forecast impact and cash-gap flags
5. **Agent: казначей** — register compile, priorities, stop at approval gate
6. **13-week calculator** — inflows/outflows/closing balance; unit tests
7. **Orchestrator** — re-run all agents on rule or decision changes
8. **UI shell** — layout: agents status, memory panel, queue, chart, detail drawer
9. **Verification** — `bun test`, `bun run build`, Playwright screenshot + walkthrough video

## Stack

| Choice | Rationale |
|--------|-----------|
| Vite + React + TypeScript | Fast SPA, official scaffold, no server needed for MVP |
| Bun | Repo standard; test runner and package manager |
| Tailwind CSS v4 | Utility styling aligned with sibling demos |
| shadcn/ui (minimal) | Corporate components without custom design system |
| recharts | 13-week composed chart with reference lines and highlights |
| Playwright (dev) | Headless verification and artifacts |

## Deferred

- Vercel deploy wiring (follow-up after PR review)
- Rule DSL beyond simple predicates
- Historical audit persistence and user accounts
- WebSocket-style “live” agent animation (static traces suffice for MVP)