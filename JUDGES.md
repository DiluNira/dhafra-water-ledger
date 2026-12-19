# Judges guide: Dhafra Water Ledger (Track 1, Environment)

Live site: https://dhafra-water-ledger.pages.dev  
The site opens straight into a read-only demo mode, so every page can be viewed without an account. To save data, open the person icon at the top right and use **Create Account** (answer the short maths question and accept the privacy notice), then sign in.

## What is real and what is simulated

| Part | Status |
|---|---|
| Daily weather (reference evapotranspiration ET0 and max temperature) for Liwa | **Real**, live from Open-Meteo |
| Irrigation engine (FAO-56 water need, irrigation efficiency, salt-leaching factor 1/(1-LF) from Ayers & Westcot, tap-water option, hose mode in L/min) | **Real code**, `src/lib/irrigation.ts` |
| Accounts, farms, meter readings, SOS records | **Real**, stored in Neon Postgres with password hashing and signed sessions |
| WhatsApp | **Simulated.** A built-in simulator builds the message in 4 languages. No live WhatsApp number is connected. The webhook code and signature check exist but are not connected to a number. |
| Meter photo reading | **Photo upload works; the reading is confirmed by the farmer.** Automatic reading with a vision model is optional and **not active** in the live demo. |
| Broken-valve spare part and supplier catalog | **Simulated** demo catalog (3 suppliers). The farmer confirms the fault. |
| Savings figures (litres saved, AED per year) | **Simulated estimates** against a 300 L per palm per day flood baseline |
| Farms "Al Mazrouei Date Farm" and "Al Mansoori Oasis" | **Demo farms**, not real customers |
| Users and testers | Two outside household balcony gardeners gave real feedback (see below). **No field trial with date-palm farmers has been done.** |
| Partnerships | **None claimed.** |

## Hardware

None. The system is software only by design: no sensors, no controllers. The farmer needs a phone with WhatsApp.

## How it works

```mermaid
flowchart LR
  F[Farmer or farm worker] --> UI[Web app: Today, Savings, Meter, SOS, WhatsApp, Farms]
  F -. daily message .-> W[WhatsApp simulator in the demo]
  UI --> API[Cloudflare Pages Functions /api]
  W --> API
  API --> M[Open-Meteo: live ET0 and temperature]
  API --> DB[(Neon Postgres: users, farms, meter readings, SOS)]
  UI --> E[Irrigation engine: FAO-56 + salt leaching + irrigation type + hose L/min]
  E --> O[Minutes and litres per palm, next salt-flush date, message in Arabic, Urdu, Hindi, English]
```

Daily flow: weather and the farm settings (palm count, irrigation type, water saltiness) go into the engine. The output is the valve run time in minutes, litres per palm, and the next salt-flush date, sent as a WhatsApp message in the farmer's language. On Fridays the farmer sends a meter photo, which is saved to the ledger.

## Technical notes (how to run)

```bash
npm install
npx tsc --noEmit
npm run build
node tests/backend-stress.test.mjs
```

Environment variables are listed in `.env.example`. With no `DATABASE_URL` the app runs in a demo fallback mode. Stack: Next.js static export, Cloudflare Pages + Pages Functions (`functions/api`), Neon Postgres (`db/schema.sql`).

## What to try (2 minutes)

1. **Today:** switch Drip, Bubbler, Flood, Hose, then Tap water, Low, Med, High. Minutes, litres per palm and the next flush date change.
2. **Today:** tap Urdu, Hindi, Arabic, EN to see the message the farmer would get.
3. **Meter:** upload a photo, confirm the reading, save it.
4. **SOS:** pick a zone, upload a photo, see the demo spare-part match.
5. **Farms:** switch between the two demo farms.

## Novelty

To our knowledge, general irrigation calculators and commercial IoT systems already exist. What we combine in one tool: an irrigation plan for date palms in Al Dhafra that includes the extra water needed to flush salt from the soil, delivered by WhatsApp in four languages, with no hardware, plus a Friday meter photo for the ledger. The salt-flush logic is in `src/lib/irrigation.ts`.

## Evidence from real users

Two outside household balcony gardeners tried the prototype. What we changed after their feedback: added a tap-water option (no salt flush), a hose mode in L/min, lowered the plant minimum to 1, and replaced technical salinity wording with plain labels. They are not date-palm farmers; this is concept feedback, not a field trial. Details are in the README section "Changes since Milestone 3" and in the in-app Outside Tester Log.
