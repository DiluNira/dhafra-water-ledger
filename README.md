# Dhafra Water Ledger (سجل مياه الظفرة)

**Team 404: Footprint Not Found** · **Tatweer Hackathon Edition 2 (Al Dhafra, UAE, Track 1: Environment)**

- **Live site (Cloudflare Pages):** https://dhafra-water-ledger.pages.dev
- **Demo video:** https://youtu.be/vwo0sDO951I
- **For judges:** start with [JUDGES.md](JUDGES.md) (what is real vs simulated, how it works, how to run it).
- **WhatsApp webhook endpoint (code is in place; not connected to a live WhatsApp Business number in the demo):** https://dhafra-water-ledger.pages.dev/api/whatsapp/webhook

## The problem

Date-palm farms in Al Dhafra are often irrigated on fixed timers or by flooding, about 300 L per palm per day all year round, which speeds up the depletion and salinisation of the Liwa aquifer. Private farm boreholes have no water tariff, so there is no price signal, and commercial IoT systems (soil probes, sensors) are expensive, corrode in salty soil, and are usually English-only. Farm workers often read Urdu, Hindi or Arabic rather than English.

## Our solution

A zero-hardware **WhatsApp-style assistant and farm-owner dashboard**. Each day it works out how long to run the valves (minutes, and litres per palm) from live weather data and the FAO-56 irrigation method, adds the extra water needed to flush salt, and compares the result with the 300 L/palm flood baseline. The daily instruction is written in **Urdu, Hindi, Arabic or English**. Farmers can log a Friday meter photo for weekly verification and report a broken valve with a suggested spare part from a local supplier catalog.

## How to try it

1. Open https://dhafra-water-ledger.pages.dev. The site opens straight into a **read-only demo mode**, so no account is needed to look around.
2. **Today:** switch between Drip, Bubbler, Flood and Hose, and between Tap water and Low / Medium / High salt. The valve runtime, litres per palm and next salt-flush date update immediately.
3. **WhatsApp:** pick a language to see the daily message preview (preview only, nothing is sent).
4. **Meter:** upload any photo, type the reading and press Save.
5. **SOS:** choose a zone and attach a photo to see a suggested spare part from the demo supplier catalog.
6. **Savings** and **Farms:** compare water used with the flood baseline and switch between the two demo farms.
7. To save your own data, open the person icon at the top right and use **Create Account** (answer the short maths question and accept the privacy notice), then sign in.

A short screen-recorded walkthrough is linked at the top of this page.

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

## Team

Diluksh Fernando (team leader), Harishma Kumar, AbdulWahab Khurram and Mohammed Ishtiaq. Commits authored as "Team 404" were made by Diluksh Fernando. Commits authored as "Ishtiaq" were made by Mohammed Ishtiaq.

## What is real vs. simulated

- **Real:** Live daily FAO-56 Reference Evapotranspiration ($ET_0$) and maximum temperature from Open-Meteo (with coordinate forwarding via `lat`/`lon`, defaulting to Liwa `23.1333°N, 53.7833°E`); the FAO-56 + Ayers & Westcot `1 / (1 - LF)` irrigation and salt-flush engine; Neon Serverless Postgres persistence (`neon_live` mode with PBKDF2-SHA256 + HMAC-SHA256 session auth) for registered accounts; and the webhook code that verifies Meta's `X-Hub-Signature-256` header (not connected to a live WhatsApp Business number in the demo).
- **Simulated (demo catalog / preview):** the preloaded demo farms (`Al Mazrouei Date Farm`, `Al Mansoori Oasis Farm`); the WhatsApp messages (previews only, nothing is sent); the Friday meter reading (the user confirms the number, automatic photo reading is not active); the 3-supplier Al Dhafra agricultural hardware demo catalog; and the unauthenticated **Interactive Demo Mode**, a local-only sandbox so anyone can try the UI without changing live database rows. Household balcony usability testers are kept in a separate **Outside Tester Log** on `/farms` and are excluded from the date-palm borehole calculator and the default farm selector.

## Dual economic buyer model

Private Abu Dhabi farm boreholes have **no volumetric water tariff**, so Dhafra Water Ledger is built around two concrete value drivers:

1. **Farmer direct ROI: borehole pump energy savings (AED/month).** Reducing excess daily valve runtime cuts borehole pump electricity or diesel use immediately. The dashboard computes editable monthly and annual AED savings from saved daily pump hours (defaulting to a `15 kW` borehole pump at the UAE agricultural tariff of `AED 0.075/kWh`, or a diesel equivalent of `AED 2.90/L`, clearly labelled as an editable estimate).
2. **Institutional buyer model (EAD and ADAFSA, proposed).** Dhafra Water Ledger is proposed as a **zero-hardware MRV (Measurement, Reporting and Verification) layer** that could support **EAD (Environment Agency – Abu Dhabi)** conservation incentives, **ADAFSA** reporting and regional Liwa aquifer tracking at a fraction of the cost of IoT telemetry. This is a proposal; no agency has agreed to anything.

## Why existing options fail Al Dhafra smallholders

| Option | Limitation in Al Dhafra |
| --- | --- |
| **Commercial IoT (Netafim / Toro / soil probes)** | High upfront cost, probes corrode in very saline soil (EAD's survey reports average soil salinity of 8–16 dS/m), English-only dashboards |
| **Fixed timers / flood schedules** | About 300 L/palm/day year-round, accelerating aquifer depletion and salinisation |
| **Dhafra Water Ledger** | Zero hardware, four-language daily message, Ayers & Westcot `1/(1-LF)` salt flushing, immediate pump energy savings (AED/month), and a proposed ground-level MRV layer aligned with EAD's 2025–2050 Adaptation Plan |

## FAO-56 agronomy and salinity physics (`src/lib/irrigation.ts`)

- **Crop evapotranspiration:** $ET_c = ET_0 \times K_c \times A_{\text{canopy}}$, with selectable seasonality (`winter`: $K_c = 0.85$; `summer` fruiting: $K_c = 1.00$) and $A_{\text{canopy}} = 14\text{ m}^2$.
- **Ayers & Westcot leaching requirement:**
  $$\text{Gross}_{\text{L/palm}} = \frac{ET_c / (1 - \text{LF})}{\eta_{\text{mode}}}$$
  where $\text{LF} \in \{0.15, 0.30, 0.40\}$ (giving a `1.667×` multiplier at 40% LF, not `1.40×`) and $\eta_{\text{mode}} \in \{0.85\text{ Drip}, 0.75\text{ Bubbler}, 0.60\text{ Flood}\}$.
- **No artificial 295 L cap:** Peak summer $ET_0$ (10–12 mm/day) is allowed to exceed the `300 L/palm` baseline honestly, triggering a **Peak Summer Deficit Warning** banner (`peakSummerDeficitWarning: true`) instead of faking positive savings.
- **Configurable hardware and dynamic flushes:** Farmers can calibrate `emitterFlowLphPerTree` (L/hr per palm) to match real drip/bubbler hardware, and salt-leaching `nextFlushDate` values are computed dynamically from `new Date() + flushCadenceDays`.

## Persistence and security architecture

- **Neon Serverless Postgres (`neon_live`) + `demo_fallback`:**
  - When `DATABASE_URL` is configured, Cloudflare Pages Functions connect over HTTPS via `@neondatabase/serverless` to the operational tables (`users`, `farms`, `meter_readings`, `valve_sos_alerts`, `whatsapp_messages`) with `data_source` (`real` | `test` | `simulated`) separation, plus `auth_challenge_nonces` and `auth_rate_limits` for registration protection. Postgres row-level security is enabled on `users`.
  - When `DATABASE_URL` is unset (local preview/offline), endpoints fall back gracefully to `demo_fallback` mode.
- **Registration protection:** a human-verification (maths) question, single-use challenge nonces to prevent replay, a limit of 5 registration attempts per IP per 15 minutes, and a privacy-policy consent step. Cloudflare Turnstile is supported if `TURNSTILE_SECRET_KEY` is set.
- **Fail-closed auth secrets (`functions/_lib/auth.ts`):** Whenever `DATABASE_URL` is configured, `AUTH_SECRET` must be set and at least 32 characters long; a missing or short secret fails closed with HTTP `500` instead of signing cookies with a fallback string. All write endpoints (`POST /api/farms`, `POST /api/meter-readings`, `POST /api/sos`, `PATCH /api/sos`, `POST /api/admin/init-db`) require an authenticated session cookie or a valid `AUTH_SECRET` Bearer token.
- **Webhook hardening and PII protection (`functions/api/whatsapp/webhook.ts`, `functions/api/farms.ts`):**
  - Production WhatsApp setups require `WHATSAPP_VERIFY_TOKEN` explicitly (no hardcoded verify-token fallback).
  - Whenever `WHATSAPP_APP_SECRET` is configured, `POST /api/whatsapp/webhook` verifies Meta's `X-Hub-Signature-256` HMAC-SHA256 header using Web Crypto (`401` on an invalid or missing signature).
  - Unauthenticated simulator payloads are marked `demoOnly: true` and never change live `real` database rows.
  - Unauthenticated `GET /api/farms` and `GET /api/whatsapp/webhook?mode=logs` responses mask worker and admin phone numbers; authenticated sessions receive full details.
- **Strict CORS and CSRF (`functions/_lib/db.ts`, `functions/_middleware.ts`):** a strict allowlist (`https://dhafra-water-ledger.pages.dev`, `http://localhost:3000`, `http://127.0.0.1:3000`, `Vary: Origin`) and strict origin validation that rejects arbitrary `*.pages.dev` subdomains.
- **Honest architecture note (Cloudflare Worker isolate memory):** The in-memory sliding-window rate limiter in `functions/_middleware.ts` and the recent-events log buffer in `functions/api/whatsapp/webhook.ts` live in per-isolate Worker memory and are therefore **best-effort per isolate**. At production scale, persistent webhook logs and globally synchronised rate-limit counters would move to Neon Postgres, Cloudflare KV / Durable Objects, or Cloudflare WAF Rate Limiting Rules.

## Local setup and verification

1. **Install, typecheck, lint, build, and run the offline unit/stress tests:**
   ```bash
   npm install
   npx tsc --noEmit
   npm run lint
   npm run build
   node tests/backend-stress.test.mjs
   ```
2. **Environment variables (see `.env.example`):**
   - `DATABASE_URL`: Neon Postgres connection string (optional for `demo_fallback`)
   - `AUTH_SECRET`: 32+ character random secret (required when `DATABASE_URL` is set)
   - `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`
   - `ADMIN_WHATSAPP_NUMBER`, `NEXT_PUBLIC_ADMIN_WHATSAPP`
   - `INVITE_CODE`: invite code for public self-registration

## Optional: 06:00 AM daily dispatch and vision OCR (not active in the demo deployment)

- **Daily dispatch endpoint (`POST /api/cron/daily-dispatch`):** Protected strictly by `Authorization: Bearer <CRON_SECRET>` (fail-closed `401` if unset or mismatched). Fetches live Liwa $ET_0$ from Open-Meteo, loads all active farms (`data_source != 'test'`), computes FAO-56 `1/(1-LF)` irrigation runtimes, and dispatches 3-line native-language WhatsApp instructions via Meta Cloud API `v21.0` when `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` are set (or returns a structured `sandbox_dry_run` summary otherwise).
- **Cloudflare Cron Trigger schedule:** Configure a Cloudflare Worker Cron Trigger at `0 2 * * *` (02:00 UTC = **06:00 AM UAE GST**) calling `POST https://dhafra-water-ledger.pages.dev/api/cron/daily-dispatch` with the header `Authorization: Bearer <CRON_SECRET>`.
- **Live vision OCR and valve diagnostics (`POST /api/vision/analyze`):** Accepts client-compressed JPEG/PNG/WebP photos (up to `1.5 MB` request body / `1.2 MB` image payload) for `/meter` and `/sos`. Uses `gemini-2.5-flash` when `GEMINI_API_KEY` is set in Cloudflare Pages Environment Variables, and falls back gracefully to `{ ok: true, mode: "client_fallback_required" }` (editable manual confirmation) when unset.

## Demo video

https://youtu.be/vwo0sDO951I

## License

License: MIT (see [LICENSE](LICENSE))
