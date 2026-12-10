# Dhafra Water Ledger (سجل مياه الظفرة)

**Team 404: Footprint Not Found** · **Tatweer Hackathon Edition 2 (Al Dhafra, UAE — Track 1: Environment)**

- **Live Deployment (Cloudflare Pages):** https://dhafra-water-ledger.pages.dev
- **Live WhatsApp Webhook:** https://dhafra-water-ledger.pages.dev/api/whatsapp/webhook

A zero-hardware **WhatsApp Business Assistant + Farm Owner Dashboard** built for Al Dhafra's **7,513 date palm farms (2.35M date palms)**. Farm workers receive daily **6:00 AM irrigation valve runtimes** in **Urdu, Hindi, Arabic, or English** via WhatsApp, submit Friday borehole water-meter photos for OCR verification, and report broken valves with instant Liwa spare-part matching—all synced live to the Farm Owner Dashboard.

---

## The Al Dhafra Challenge

- **Scale:** 7,513 date palm farms across Al Dhafra (Liwa, Mezaira'a, Arada, Madinat Zayed) supporting **2.35 million date palms**.
- **Over-Irrigation:** Traditional fixed-timer and flood schedules frequently pump **~300 L/palm/day**, whereas FAO-56 winter/moderate-ET0 date palm demand ranges between **60–180 L/palm/day** depending on irrigation efficiency and salinity leaching.
- **Salinity Stress:** Over **60% of regional boreholes** exhibit elevated groundwater salinity (**20–40+ dS/m**), requiring disciplined salt-leaching flushes rather than blind daily over-pumping.
- **Hardware Barrier:** Deploying IoT soil probes and telemetry controllers across thousands of remote farms is slow and capital-intensive. Workers already use **WhatsApp** every morning.

---

## Architecture & Tech Stack

- **Framework & Hosting:** Next.js (App Router static export, TypeScript) + Tailwind CSS + Lucide React + Recharts deployed on **Cloudflare Pages** (`*.pages.dev`) with **Cloudflare Pages Functions** (`functions/api/`).
- **Live Evapotranspiration Weather (`functions/api/weather.ts`):** Fetches real-time daily FAO-56 Reference Evapotranspiration (`et0_fao_evapotranspiration`) and max temperature for Liwa (`23.13°N, 53.78°E`) via the keyless [Open-Meteo API](https://open-meteo.com/), with an automatic offline fallback (`ET0 = 3.5 mm/day`).
- **FAO-56 Date Palm & Leaching Engine (`src/lib/irrigation.ts`):**
  - Calculates crop water requirement ($ET_c = ET_0 \times K_c \times A_{canopy}$)
  - Adjusts for groundwater salinity leaching fraction (`+15%` Low, `+30%` Medium, `+40%` High)
  - Scales by delivery mode efficiency (`Drip 85%`, `Bubbler 75%`, `Flood Basin 60%`)
  - Outputs exact **valve runtime minutes** and litres/palm savings vs. the 300 L baseline.
- **WhatsApp Business Cloud API Webhook (`functions/api/whatsapp/webhook.ts`):**
  - `GET /api/whatsapp/webhook`: Official Meta webhook verification (`hub.mode=subscribe`, `hub.verify_token`, `hub.challenge`) + `?mode=logs` inspection endpoint.
  - `POST /api/whatsapp/webhook`: Parses both official Meta Cloud API payloads and interactive dashboard simulator payloads, classifies intent (`runtime`, `ocr`, `sos`), computes live FAO-56 schedule, and optionally dispatches replies via Meta Graph API (`v21.0`).
- **Zero-DB Hackathon Persistence:** Pre-loaded realistic Al Dhafra farms (`Al Mazrouei Date Farm`, `Al Mansoori Oasis Farm`, `Al Dhaheri Heritage Grove`) synced to browser `localStorage` so zero external database setup is required.

---

## Local Setup & WhatsApp Webhook Testing

1. **Build & deploy to Cloudflare Pages:**
   ```bash
   npm install
   npm run build
   npx wrangler pages deploy out --project-name=dhafra-water-ledger --branch=main
   ```
   Or test the static export + Functions locally with `npx wrangler pages dev out`.

2. **Environment variables (`.env.example` / Cloudflare Pages Secrets):**
   ```env
   WHATSAPP_TOKEN=your_meta_cloud_api_access_token
   WHATSAPP_PHONE_NUMBER_ID=your_whatsapp_business_phone_number_id
   WHATSAPP_VERIFY_TOKEN=dhafra_water_verify_2026
   ```

3. **Verify the Live WhatsApp Webhook (`GET` & `POST`):**
   ```bash
   # Meta Webhook Verification
   curl "https://dhafra-water-ledger.pages.dev/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=dhafra_water_verify_2026&hub.challenge=123456"

   # Simulate incoming Urdu worker runtime query
   curl -X POST https://dhafra-water-ledger.pages.dev/api/whatsapp/webhook \
     -H "Content-Type: application/json" \
     -d '{"from":"+971504821930","text":"runtime","language":"ur","palmCount":313,"mode":"drip","salinity":"high"}'
   ```

---

## Real-Farmer Field Testing Plan (Dec 11–15, 2026)

| Date | Milestone | Location / Participants | Success Metric |
| :--- | :--- | :--- | :--- |
| **Dec 11** | Baseline audit & WhatsApp onboarding | 3 partner farms in **Mezaira'a & Arada, Liwa** | Borehole flow-rate calibration + worker language setup (Urdu/Hindi/Arabic) |
| **Dec 12** | First automated 6:00 AM ET0 push + Salt-Leaching Flush | Live Open-Meteo feed for Liwa (`23.13°N, 53.78°E`) | Worker replies `1` on valve close within ±10 min of target runtime |
| **Dec 13** | Friday Borehole Meter Photo OCR pilot | Existing analog/digital farm borehole meters | ≥95% OCR digit extraction accuracy synced to Owner Dashboard |
| **Dec 14** | Broken Valve SOS & Mezaira'a Hardware Match drill | Zone B valve failure simulation + local supplier check | Owner alert + Mezaira'a souq spare-part match confirmed < 60 min |
| **Dec 15** | 5-Day Water Savings Review & Hackathon Demo | Farm owners + Tatweer Hackathon judges | Quantified L/palm reduction vs. 300 L/day historical baseline |
