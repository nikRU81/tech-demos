# PLAN — supplier-quote-compare

**Management task:** a manager compares two or three supplier commercial proposals (КП) for the same bill of materials in one screen, sees where price or volume diverges from the specification, and gets a per-supplier verdict: брать / уточнить / отклонить.

## Goal
One screen compares 2–3 synthetic supplier КП against a shared specification, highlights price and volume outliers in rubles, and shows verdict badges брать / уточнить / отклонить — powered by Inkling 2 Mini via Tinker (or demo pre-extracts) and deterministic comparison in TypeScript.

## Single-user MVP
- Synthetic BoQ (~12 lines) for anonymized «Участок УП-7, ремонт участка МН-04» (invented materials and services, units, volumes, reference prices in RUB).
- Three bundled scan-like КП PNGs in `public/quotes/` plus pre-extracted JSON per quote with seeded deviations (one quote clearly best, one with price/missing-line issues, one with volume and systematic price problems).
- UI (Russian): three quotes visible with scan thumbnails; shared spec table; line-item comparison matrix with highlighted price/volume discrepancies; per-supplier totals; verdict badge брать / уточнить / отклонить with short reasons.
- `POST /api/extract`: Inkling 2 Mini (`openai` SDK → Tinker) when `TINKER_API_KEY` set; otherwise return bundled extraction + demo banner.
- Pure comparison in `src/features/compare/` with `bun test`.
- `scripts/extract-with-tinker.sh` documenting Tinker curl usage.
- `vercel.json` with `{"framework":"nextjs"}`.

## Out of scope
- Real companies, sites, clients, cost codes, or norm references (synthetic only).
- User auth, persistence, live PDF upload in MVP (bundled scans only).
- Multi-user workflows or approval chains.

## Outcome-oriented tasks
1. Scaffold `apps/supplier-quote-compare/` via `bunx create-next-app` (TS, Tailwind, App Router), `bunfig.toml`, `bun install`.
2. shadcn/ui: `button`, `card`, `badge`, `table`, `alert`, `scroll-area`, `separator`.
3. Domain: specification + quote types, synthetic `data/specification.ts`, `data/quotes.ts`, pre-extracted `data/extractions/*.json`.
4. Comparison engine: line match by normalized name + unit, compare volume/price vs spec, per-supplier verdict rules; tests.
5. Generate scan-like КП PNGs (script SVG→PNG) under `public/quotes/`.
6. UI layout and demo-mode banner; wire extract API + client flow without double-fetch on selection.
7. README (Tinker / Inkling env, demo mode), `.env.example`, `scripts/extract-with-tinker.sh`.
8. Validation: `bun test`, `bun run build`, browser demo flow, screenshot + video for PR.

## Stack
- **Bun** — runtime, tests, install policy.
- **Next.js App Router** — server route for Tinker, matches sibling apps.
- **shadcn/ui + Tailwind** — comparison UI.
- **openai + Tinker** — multimodal КП extraction when keyed.
- **Static TS data + JSON** — specification and demo extractions.

## Deferred
- Live PDF upload and drag-and-drop.
- Email export of comparison summary.
- Historical quote versioning.

## Pitch (for humans)
- За минуту: менеджер сравнивает КП поставщиков с техспецификацией, видит расхождения по цене и объёму в рублях и решение по каждому поставщику — брать, уточнить или отклонить.