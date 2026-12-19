# Dhafra Water Ledger (سجل مياه الظفرة)

**Team 404: Footprint Not Found** · **Tatweer Hackathon Edition 2 (Al Dhafra, UAE — Track 1: Environment)**

- **Live Deployment (Cloudflare Pages):** https://dhafra-water-ledger.pages.dev
- **WhatsApp Webhook Endpoint:** https://dhafra-water-ledger.pages.dev/api/whatsapp/webhook
- **For judges:** start with [JUDGES.md](JUDGES.md) (what is real vs simulated, how it works, how to run it).
- **Demo video:** (link added before the deadline)

A zero-hardware **WhatsApp Business Assistant + Farm Owner Dashboard** built for Al Dhafra's date palm farms. Farm workers receive daily **6:00 AM irrigation valve runtimes** in **Urdu, Hindi, Arabic, or English** via WhatsApp, submit Friday borehole water-meter photos for weekly verification, and report broken valves with instant Liwa/Al Dhafra spare-part matching—synced to a live Neon Postgres-backed Farm Owner Dashboard.

## Changes since Milestone 3

Based on feedback from our two outside testers (a household balcony gardener and a neighbour who waters by hose):

- Added a "Tap water" option with no salt flush, for gardens that don't use saline borehole water.
- Added a Hose mode that works in litres per minute and shows minutes and litres per palm.
- Lowered the plant minimum to 1 so small gardens can use it.
- Replaced technical salinity wording with plain-language labels and decluttered the Today header.
- Corrected the salt-flush labels to the real extra water (about +18% / +43% / +67%).
- Added multi-tenant accounts and farm-ownership checks on the API.
- Softened claims: the EAD/ADAFSA lines now say "proposed", and simulated data is labelled on every page.
- Meter and SOS pages now say plainly that the farmer confirms the reading or fault (automatic photo reading is optional and not active in the demo).
- Added a human-verification step on registration and a privacy policy page.
- Added an Outside Tester Log (2 testers) showing what they said and what we changed.

Commits authored as "Team 404" were made by team member Diluksh Fernando.

## What Is Real vs. Simulated

- **Real:** Live daily FAO-56 Reference Evapotranspiration ($ET_0$) and max temperature from Open-Meteo (with coordinate forwarding via `lat`/`lon`, defaulting to Liwa `23.1333°N, 53.7833°E`), the FAO-56 + Ayers & Westcot `1 / (1 - LF)` agronomy engine, Neon Serverless Postgres persistence (`neon_live` mode with PBKDF2-SHA256 + HMAC-SHA256 session auth), and Meta Cloud API webhook verification (`X-Hub-Signature-256`).
- **Simulated (Demo Catalog / Preview):** Preloaded Al Dhafra demo farms (`Al Mazrouei Date Farm`, `Al Mansoori Oasis Farm`), simulated Friday meter OCR extraction, the 3-supplier Al Dhafra agricultural hardware demo catalog, and unauthenticated **Interactive Demo Mode** (local-only sandbox for judges so they can test UI actions without mutating live Neon rows). Household balcony usability testers are separated into a dedicated **Usability & UX Test Log** on `/farms` and excluded from the date-palm borehole calculator and default farm selector.

## Dual Economic Buyer Model

Private Abu Dhabi farm boreholes have **no volumetric water tariff**, so Dhafra Water Ledger is built around two concrete value drivers:

1. **Farmer Direct ROI — Borehole Pump Energy Savings (AED/month):** Reducing excess daily valve runtime cuts borehole pump electricity or diesel consumption immediately. The dashboard computes editable monthly and annual AED savings from saved daily pump hours (defaulting to a `15 kW` borehole pump at the UAE agricultural tariff of `AED 0.075/kWh` or diesel equivalent `AED 2.90/L`, clearly labeled as an editable estimate).
2. **Institutional / B2G Buyer Model (EAD & ADAFSA — Proposed):** Dhafra Water Ledger is proposed as a **zero-hardware MRV (Measurement, Reporting, and Verification) layer** that could support **EAD (Environment Agency – Abu Dhabi)** conservation incentives, **ADAFSA** reporting, and regional Liwa aquifer tracking at an estimated fraction of IoT telemetry cost.

## Why Existing Options Fail Al Dhafra Smallholders

| Option | Limitation in Al Dhafra |
| --- | --- |
| **Commercial IoT (Netafim / Toro / soil probes)** | High upfront capex, probe corrosion in >40 dS/m hypersaline soils (60% of Al Dhafra samples per EAD), English-only dashboards |
| **Fixed Timers / Flood Schedules** | ~300 L/palm/day year-round, accelerating aquifer depletion and salinization |
| **Dhafra Water Ledger** | Zero hardware, 4-language WhatsApp, Ayers & Westcot `1/(1-LF)` salinity flushing, immediate pump energy savings (AED/month), and proposed ground-level MRV targeting EAD's 2025–2050 Adaptation Plan |

## FAO-56 Agronomy & Salinity Physics (`src/lib/irrigation.ts`)

- **Crop Evapotranspiration:** $ET_c = ET_0 \times K_c \times A_{\text{canopy}}$, with selectable seasonality (`winter`: $K_c = 0.85$; `summer` fruiting: $K_c = 1.00$) and $A_{\text{canopy}} = 14\text{ m}^2$.
- **Ayers & Westcot Leaching Requirement:**
  $$\text{Gross}_{\text{L/palm}} = \frac{ET_c / (1 - \text{LF})}{\eta_{\text{mode}}}$$
  where $\text{LF} \in \{0.15, 0.30, 0.40\}$ (giving a `1.667×` multiplier at 40% LF, not `1.40×`) and $\eta_{\text{mode}} \in \{0.85\text{ Drip}, 0.75\text{ Bubbler}, 0.60\text{ Flood}\}$.
- **No Artificial 295 L Cap:** Peak summer $ET_0$ (10–12 mm/day) is allowed to exceed the `300 L/palm` baseline honestly, triggering a **Peak Summer Deficit Warning** banner (`peakSummerDeficitWarning: true`) instead of faking positive savings.
- **Configurable Hardware & Dynamic Flushes:** Farmers can calibrate `emitterFlowLphPerTree` (L/hr per palm) to match real drip/bubbler hardware, and salt-leaching `nextFlushDate` values are computed dynamically from `new Date() + flushCadenceDays`.

## Persistence & Security Architecture

- **Neon Serverless Postgres (`neon_live`) + `demo_fallback`:**
  - When `DATABASE_URL` is configured, Cloudflare Pages Functions connect over HTTPS via `@neondatabase/serverless` to 5 operational tables (`users`, `farms`, `meter_readings`, `valve_sos_alerts`, `whatsapp_messages`) with `data_source` (`real` | `test` | `simulated`) separation.
  - When `DATABASE_URL` is unset (local preview/offline), endpoints gracefully fall back to `demo_fallback` mode.
- **Fail-Closed Auth Secrets (`functions/_lib/auth.ts`):** Whenever `DATABASE_URL` is configured, `AUTH_SECRET` must be set and at least 32 characters long; missing or short secrets fail closed with HTTP `500` instead of signing cookies with a fallback string. All write endpoints (`POST /api/farms`, `POST /api/meter-readings`, `POST /api/sos`, `PATCH /api/sos`, `POST /api/admin/init-db`) require an authenticated session cookie or valid `AUTH_SECRET` Bearer token.
- **Webhook Hardening & PII Protection (`functions/api/whatsapp/webhook.ts`, `functions/api/farms.ts`):**
  - Production WhatsApp setups require `WHATSAPP_VERIFY_TOKEN` explicitly (no hardcoded verify-token fallback).
  - Whenever `WHATSAPP_APP_SECRET` is configured, `POST /api/whatsapp/webhook` verifies Meta's `X-Hub-Signature-256` HMAC-SHA256 header using Web Crypto (`401` on invalid/missing signature).
  - Unauthenticated simulator payloads are marked `demoOnly: true` and never mutate live `real` DB rows.
  - Unauthenticated `GET /api/farms` and `GET /api/whatsapp/webhook?mode=logs` responses mask worker/admin phone numbers; authenticated sessions receive full details.
- **Strict CORS & CSRF (`functions/_lib/db.ts`, `functions/_middleware.ts`):** Strict allowlist (`https://dhafra-water-ledger.pages.dev`, `http://localhost:3000`, `http://127.0.0.1:3000`, `Vary: Origin`) and strict origin validation that rejects arbitrary `*.pages.dev` subdomains.
- **Honest Architecture Note (Cloudflare Worker Isolate Memory):** The in-memory sliding-window rate limiter in `functions/_middleware.ts` and the recent-events log buffer in `functions/api/whatsapp/webhook.ts` live in per-isolate Worker memory and are therefore **best-effort per isolate**. At production scale, persistent webhook logs and globally synchronized rate-limit counters move to Neon Postgres, Cloudflare KV / Durable Objects, or Cloudflare WAF Rate Limiting Rules.

## Local Setup & Verification

1. **Install, typecheck, lint, build, and run offline unit/stress tests:**
   ```bash
   npm install
   npx tsc --noEmit
   npm run lint
   npm run build
   node tests/backend-stress.test.mjs
   ```
2. **Environment variables (see `.env.example`):**
   - `DATABASE_URL` — Neon Postgres connection string (optional for `demo_fallback`)
   - `AUTH_SECRET` — 32+ char random secret (required when `DATABASE_URL` is set)
   - `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`
   - `ADMIN_WHATSAPP_NUMBER`, `NEXT_PUBLIC_ADMIN_WHATSAPP`
   - `INVITE_CODE` — invite code for public self-registration

## Optional: 06:00 AM Daily Dispatch & Vision OCR (not active in the demo deployment)

- **Daily Dispatch Endpoint (`POST /api/cron/daily-dispatch`):** Protected strictly by `Authorization: Bearer <CRON_SECRET>` (fail-closed `401` if unset or mismatched). Fetches live Liwa $ET_0$ from Open-Meteo, loads all active farms (`data_source != 'test'`), computes FAO-56 `1/(1-LF)` irrigation runtimes, and dispatches 3-line native-language WhatsApp instructions via Meta Cloud API `v21.0` when `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` are set (or returns a structured `sandbox_dry_run` summary otherwise).
- **Cloudflare Cron Trigger Schedule:** Configure a Cloudflare Worker Cron Trigger at `0 2 * * *` (02:00 UTC = **06:00 AM UAE GST**) calling `POST https://dhafra-water-ledger.pages.dev/api/cron/daily-dispatch` with header `Authorization: Bearer <CRON_SECRET>`.
- **Live Vision OCR & Valve Diagnostics (`POST /api/vision/analyze`):** Accepts client-compressed JPEG/PNG/WebP photos (up to `1.5 MB` request body / `1.2 MB` image payload) for `/meter` and `/sos`. Uses `gemini-2.5-flash` when `GEMINI_API_KEY` is set in Cloudflare Pages Environment Variables, and gracefully falls back to `{ ok: true, mode: "client_fallback_required" }` (editable manual/client confirmation) when unset.

## Demo Video

- **Demo video:** [PASTE_DEMO_VIDEO_URL_HERE] *(replace before final submission)*

## License

License: MIT (see [LICENSE](LICENSE))
