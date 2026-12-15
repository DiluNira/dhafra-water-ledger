# Dhafra Water Ledger — Design System (`DESIGN.md`)

Design direction and token reference derived from `unslop-ui`, `cinematic-ui` (App Mode), and `impeccable`.

## Direction

- **Product:** Daily 06:00 FAO-56 valve-runtime dispatcher and borehole water ledger for Al Dhafra date palm farm owners and multilingual field workers.
- **Character:** Exact, arid-calm, instrumental.
- **World:** Liwa limestone hydrology and surveyed aquifer ledgers.
- **Moments:**
  1. **Shot-One Hydrological Calibration Loader (`CinematicLoader.tsx`):** 1px borehole-to-palm schematic calibrating to live Liwa ET0 (`mm/day`) before revealing the dashboard via a `clip-path` shutter wipe (`cubic-bezier(0.22, 1, 0.36, 1)`).
  2. **Hydrological Allocation Band (`DashboardClient.tsx`):** Asymmetric 5+7 hairline ledger band with a GPU-composited `scaleX` allocation bar comparing FAO-56 daily litres/palm against the `300 L` Al Dhafra baseline, paired with a mechanical borehole odometer register and hydraulic fault tickets in `WhatsAppPanel.tsx`.
- **Signature:** Monospace hydrological coordinates and meter serials (`23.13°N 53.78°E · LIWA-MZR-0313`) alongside geometric status marks (filled circle = active/verified, diamond = high salinity leaching, square = hydraulic valve fault).

## Color Tokens

| Role | Token | Value |
|---|---|---|
| Ground | `--ground` | `#f6f5f1` (warm limestone) |
| Surface | `--surface` | `#ffffff` |
| Raised / track | `--surface-raised` | `#efede7` |
| Subtle surface | `--surface-subtle` | `#faf9f6` |
| Hairline | `--hairline` | `rgba(23, 23, 21, 0.09)` |
| Primary ink | `--ink-primary` | `#171715` |
| Secondary ink | `--ink-secondary` | `#52504a` |
| Muted ink | `--ink-muted` | `#736f67` |
| Primary accent | `--accent` | `#0f4c5c` (Oasis Teal) |
| Positive status | `--status-ok` | `#157347` |
| Warning status | `--status-warn` | `#9a5b13` |
| Fault status | `--status-fail` | `#b91c1c` |

## Typography & Scale

- **Weights:** `400` (regular) and `500` (medium), with `600` reserved for inline numeric targets inside message previews. No `700–900` weights, no italic emphasis, no uppercase tracked labels.
- **Numbers:** `tabular-nums` (`font-variant-numeric: tabular-nums`) across every schedule, volume, percentage, and coordinate.
- **Headings & labels:** Sentence case throughout, no exclamation marks, no trailing periods on short UI labels.

## Radius & Spacing

- **Grid:** Strict 4px scale (`4, 8, 12, 16, 20, 24, 32`).
- **Nested radius:** `inner = outer - padding` (`16px` outer ledger sheet -> `12px` card -> `8px` button/input -> `6px` status chip/keycap).

## Motion (`--ease-cinema: cubic-bezier(0.22, 1, 0.36, 1)`)

- **Allowed properties:** `transform`, `opacity`, `clip-path`, `stroke-dashoffset`, `color`, `background-color`, `border-color`.
- **Frequency rule:** Interactive controls (`150ms`), message stream entries (`220ms`), numeric roll (`280ms`), opening calibration shutter (`420ms`).
- **Accessibility:** Full `@media (prefers-reduced-motion: reduce)` fallback snaps transitions and skips the opening loader.

## Brand Logos

Drop custom SVG/PNG assets into `public/logos/` and pass `src` to `src/components/BrandMark.tsx` (or replace the inline SVG mark inside `BrandMark.tsx`).
