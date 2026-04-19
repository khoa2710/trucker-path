# Dispatch Copilot

**HOS-aware Smart Dispatch + Cost Intelligence for small trucking fleets.**
ASU Globehack 2026 · Trucker Path track.

## 🚀 Try it live

[![Try it — live demo](https://img.shields.io/badge/Try%20it-live%20demo-16a34a?style=for-the-badge&logo=vercel&logoColor=white)](https://dispatch-copilot.onrender.com)

> First load may cold-start for ~30 sec (free tier). Demo fleet: **Rivera Freight** — 7 drivers, 7 trucks, 10 loads, 25 alerts over a 48-hour window.
>
> **Tour:** `/` Ready Now → `/loads` pick a load → candidate ranking → `/cost` margin analysis → `/alerts` live feed.

Dispatch Copilot is a single web app for Maria — the human dispatcher at
Rivera Freight, a 7-truck carrier running out of Phoenix. It answers two
questions per load, per shift:

1. **Who should I send on this load right now?** — a filter-then-rank engine
   that respects FMCSA Hours-of-Service, equipment, preferences, and
   profitability.
2. **Are we actually making money on it?** — per-load, per-driver, per-lane
   cost-per-mile and margin, with anomaly callouts.

Spoken briefings and alerts are delivered via ElevenLabs TTS so Maria can
hear what's changing while she's on the phone with a broker.

---

## Architecture at a glance

- **Next.js 14.2** App Router, all server components by default.
- **Prisma 5.14 + SQLite** — zero-config demo DB (`prisma/dev.db`).
- **Tailwind 3.4 + hand-rolled shadcn-style primitives** in `components/ui/`.
- **MapLibre GL JS 4** with OpenFreeMap tiles — no Mapbox key required.
- **TanStack Query 5** for client-side data fetching where needed.
- **Server-Sent Events** for live alert streaming (`/api/alerts/stream`).
- **Recharts 2** for the Cost Intelligence dashboard.
- **Zod 3** for API boundary validation.
- **Vitest 1.6** for unit tests on HOS, ELD, cost, and scoring logic.
- **ElevenLabs** server SDK for TTS (fully optional — app degrades
  gracefully without a key).
- **NavPro adapter** abstracts Trucker Path routing / POI lookups; default
  implementation is a deterministic local stub backed by `lib/navpro/fixtures.ts`.

## Project layout

```
app/
  (dashboard)/
    page.tsx                 Ready-Now Board (driver cards, HOS bars, "Brief me")
    loads/[id]/page.tsx      Load detail + candidate ranker + explanation card
    fleet/page.tsx           Fleet map + roster + ELD export links
    cost/page.tsx            Cost Intelligence dashboard
    cost/{driver,lane,route}/[id]/page.tsx  Drill-downs
    alerts/page.tsx          Live SSE alert feed
  api/
    candidates/              POST: rank drivers for a load
    assign/                  POST: commit a driver → load assignment
    brief/                   GET : dispatcher briefing text
    voice/                   POST: ElevenLabs TTS proxy (returns audio/mpeg)
    alerts/stream/           GET : SSE feed
    telemetry/simulate/      POST: advance the sim clock
    eld/export/[driverId]/   GET : FMCSA-compliant CSV export
    cost/[scope]/            GET : cost snapshots by scope
lib/
  hos/     FMCSA 49 CFR 395 clock — 11/14, 30-min break, 60/70 cycle, 34h restart
  eld/     Mock FMCSA ELD event generator + 3-level data-check value calc
  cost/    Cost-per-mile, revenue-per-mile, margin, corridor cost index
  scoring/ Hard filters → soft weighted ranking → human-readable explanation
  navpro/  Adapter interface + local stub + live client scaffold
  dispatch/engine.ts  End-to-end rank flow
  simulator/tick.ts   Advances in-transit trips and fires alerts
  elevenlabs/tts.ts   TTS stream
components/
  driver-card, hos-bars, candidate-list, explanation-card, cpm-card,
  cost-charts, margin-by-driver-link, fleet-map, alert-feed, speak-button
prisma/
  schema.prisma, seed.ts, migrations/
```

## Prerequisites

- Node 20+
- pnpm 9 (`corepack enable` or use the bundled `./.bin/pnpm` in this repo)

## Quickstart

```bash
pnpm install
cp .env.local.example .env
pnpm setup          # prisma migrate dev --name init && prisma db seed
pnpm dev            # http://localhost:3000
```

Useful scripts:

```bash
pnpm test                 # run the 48-test Vitest suite
pnpm build                # Next.js production build (also typechecks)
pnpm prisma:reset         # nuke + re-migrate + re-seed
pnpm prisma:studio        # browse the SQLite DB
```

## Environment variables

See `.env.local.example`. All are optional except `DATABASE_URL`.

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | Prisma datasource | `file:./prisma/dev.db` |
| `ELEVENLABS_API_KEY` | Enables voice briefs and HIGH-severity alert voice | unset — voice disabled |
| `ELEVENLABS_VOICE_ID_DISPATCH` | Dispatcher voice ID | `pNInz6obpgDQGcFmaJgB` (Adam) |
| `NAVPRO_MODE` | `stub` (default) or `live` | `stub` |
| `NAVPRO_API_KEY` | Required when `NAVPRO_MODE=live` | — |
| `EIA_API_KEY` | (Optional) pull live #2 diesel prices | — |
| `OPENAI_API_KEY` | (Optional) LLM-drafted explanations | — |

Without an ElevenLabs key the **Brief me** button and alert voice silently
no-op and a muted badge is shown — everything else works.

## Seed data (Rivera Freight)

`pnpm prisma:seed` populates:

- 1 fleet (Rivera Freight, USDOT 1234567, Phoenix AZ)
- 7 drivers with realistic HOS snapshots, home bases, equipment profiles,
  and preferences
- 7 trucks (mix of Peterbilt, Freightliner, Kenworth; dry van + reefer;
  one step-deck flatbed)
- 10 loads covering Ready-Now, in-transit, detention, hazmat-reject, and
  restart scenarios
- 6 months of `CostSnapshot` rows per driver + weekly fleet-wide rollups,
  including a deliberate **corridor anomaly** on PHX↔DAL (I-40 NM premium)
- 48 hours of FMCSA-compliant telemetry events per driver
- Seeded alerts (`ELD_MALFUNCTION`, `HOS_WARNING`, `IDLE_LONG`)
- Fuel purchases aligned to the telemetry stops

## Demo script (5 minutes)

1. **Ready-Now Board** (`/`). Three ready drivers, one warning. Click
   **Brief me** — if ElevenLabs is configured, Maria hears today's status.
2. **Load detail** (`/loads/PHX-010`). Ranked candidates with
   filter-then-score. Click **Explain** on #1 — see the factor breakdown
   and why Carlos beats Maya by $0.07/mi margin.
3. **CPM card** on the same page — per-load stacked bar of fuel, driver
   pay, fixed, variable, overhead, deadhead penalty.
4. **Cost Intelligence** (`/cost`). Scroll to the corridor heatmap — the
   I-40 NM cell is red. Click it → lane drill-down explains the +$0.14/mi
   fuel premium and a suggested DAL-ABQ backhaul worth +$0.11/mi.
5. **Alerts** (`/alerts`). POST `/api/telemetry/simulate?minutes=30` or
   click **Advance simulator +30 min** — watch an HOS warning appear live
   over SSE (and, with ElevenLabs, hear it spoken).
6. **Fleet** (`/fleet`). Download a driver's ELD CSV — it validates
   against the 49 CFR 395 Subpart B Appendix A header, user list, CMV
   list, event list, and 3-level data-check-value structure.

## Testing

```
$ pnpm test
 ✓ lib/hos/clock.test.ts   (16 tests)
 ✓ lib/cost/cost.test.ts    (9 tests)
 ✓ lib/scoring/ranker.test.ts (10 tests)
 ✓ lib/eld/eld.test.ts     (13 tests)
Tests  48 passed (48)
```

## Non-goals

- Not a broker / load-board integration — no real DAT or Truckstop APIs.
- Not a real ELD — the generator emits FMCSA-shaped records for
  demonstration and testing. Do **not** transmit these to an eRODS audit.
- Not a payroll / IFTA / accounting system. The CPM engine uses
  industry-average ATRI factors tuned to April 2026 fuel prices.

## Attribution

- Industry CPM calibration: ATRI "An Analysis of the Operational Costs of
  Trucking" (2024 edition benchmarks).
- HOS rules: 49 CFR 395 Subpart B.
- ELD event schema: 49 CFR 395 Subpart B Appendix A.
- Map tiles: [OpenFreeMap](https://openfreemap.org/).
- Hackathon framing: Trucker Path / NavPro 2026 track brief.

---

Built in a 36-hour sprint for ASU Globehack 2026.
