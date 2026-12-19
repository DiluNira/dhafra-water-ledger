"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Droplets,
  ExternalLink,
  Send,
  X,
} from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { MOTION_EASE, PageTransition } from "./MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";
import {
  BASELINE_LITRES_PER_TREE,
  IRRIGATION_MODES,
  IrrigationMode,
  SALINITY_TIERS,
  SalinityTier,
  SeasonMode,
  WorkerLanguage,
} from "@/lib/irrigation";
import {
  buildWaMeLink,
  formatDailyPushMessage,
  parseWhatsAppBoldSegments,
} from "@/lib/messages";

const MODE_OPTIONS: { id: IrrigationMode; label: string; eff: string }[] = [
  { id: "drip", label: "Drip", eff: "85%" },
  { id: "bubbler", label: "Bubbler", eff: "75%" },
  { id: "flood", label: "Flood", eff: "60%" },
  { id: "hose", label: "Hose", eff: "L/min" },
];

const SALINITY_OPTIONS: {
  id: SalinityTier;
  label: string;
  flush: string;
  plainLabel: string;
}[] = [
  { id: "tap", label: "Tap water", flush: "No flush", plainLabel: "Tap water · No salt flush" },
  { id: "low", label: "Low", flush: "+18% salt flush", plainLabel: "Low salt · +18% extra water to flush salt" },
  { id: "medium", label: "Med", flush: "+43% salt flush", plainLabel: "Medium salt · +43% extra water to flush salt" },
  { id: "high", label: "High", flush: "+67% salt flush", plainLabel: "High salt · +67% extra water to flush salt" },
];

const SEASON_OPTIONS: { id: SeasonMode; label: string }[] = [
  { id: "winter", label: "Winter Mode" },
  { id: "summer", label: "Peak Summer" },
];

const LANG_OPTIONS: { id: WorkerLanguage; native: string; dir: "rtl" | "ltr" }[] = [
  { id: "ur", native: "Urdu · اردو", dir: "rtl" },
  { id: "hi", native: "Hindi · हिन्दी", dir: "ltr" },
  { id: "ar", native: "Arabic · العربية", dir: "rtl" },
  { id: "en", native: "EN", dir: "ltr" },
];

interface WaterAllocationGaugeProps {
  grossLitresPerTree: number;
  runtimeMinutes: number;
  summaryLabel: string;
  isDeficit: boolean;
}

function WaterAllocationGauge({
  grossLitresPerTree,
  runtimeMinutes,
  summaryLabel,
  isDeficit,
}: WaterAllocationGaugeProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `dwl-gauge-clip-${uid}`;
  const gradId = `dwl-gauge-grad-${uid}`;
  const ringGradId = `dwl-ring-grad-${uid}`;

  const radius = 96;
  const circumference = 2 * Math.PI * radius;
  const fillRatio = Math.max(0.18, Math.min(0.92, grossLitresPerTree / 360));
  const ringRatio = Math.max(0.1, Math.min(1, runtimeMinutes / 180));
  const targetDashOffset = circumference * (1 - ringRatio);
  const liquidTopY = 192 - fillRatio * 164;

  // Graduated surveyor ticks around outer ring
  const ticks = useMemo(() => {
    return Array.from({ length: 24 }, (_, i) => {
      const deg = (i * 360) / 24;
      const rad = (deg * Math.PI) / 180;
      const isMajor = i % 6 === 0;
      const r1 = isMajor ? 105 : 106;
      const r2 = 110;
      return {
        x1: 110 + Math.cos(rad) * r1,
        y1: 110 + Math.sin(rad) * r1,
        x2: 110 + Math.cos(rad) * r2,
        y2: 110 + Math.sin(rad) * r2,
        isMajor,
      };
    });
  }, []);

  return (
    <div className="relative mx-auto flex w-full max-w-[236px] flex-col items-center">
      <div className="relative h-[224px] w-[224px]">
        <svg
          viewBox="0 0 220 220"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`Water allocation gauge: ${grossLitresPerTree} litres per palm, ${runtimeMinutes} minutes runtime`}
        >
          <defs>
            <clipPath id={clipId}>
              <circle cx="110" cy="110" r="82" />
            </clipPath>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={isDeficit ? "#F97316" : "#38A3E0"}
                stopOpacity="0.48"
              />
              <stop
                offset="100%"
                stopColor={isDeficit ? "#9A3412" : "#12372A"}
                stopOpacity="0.72"
              />
            </linearGradient>
            <linearGradient id={ringGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isDeficit ? "#F97316" : "#38A3E0"} />
              <stop offset="65%" stopColor={isDeficit ? "#C2410C" : "#1D6FA5"} />
              <stop offset="100%" stopColor="#D9BA8C" />
            </linearGradient>
          </defs>

          {/* Outer graduated surveyor ticks */}
          {ticks.map((t, idx) => (
            <line
              key={idx}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke="#D9BA8C"
              strokeOpacity={t.isMajor ? "0.55" : "0.22"}
              strokeWidth={t.isMajor ? "1.6" : "1"}
            />
          ))}

          {/* Track ring */}
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke="rgba(217, 186, 140, 0.16)"
            strokeWidth="7"
          />

          {/* Glowing Cerulean / Alert Arc */}
          <motion.circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={`url(#${ringGradId})`}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetDashOffset }}
            transition={{ type: "spring", stiffness: 120, damping: 22 }}
            transform="rotate(-90 110 110)"
            style={{
              filter: isDeficit
                ? "drop-shadow(0 0 8px rgba(249, 115, 22, 0.55))"
                : "drop-shadow(0 0 8px rgba(56, 163, 224, 0.5))",
            }}
          />

          {/* Inner vessel */}
          <circle
            cx="110"
            cy="110"
            r="82"
            fill="#091713"
            stroke="rgba(217, 186, 140, 0.24)"
            strokeWidth="1"
          />

          {/* Dual-layer animated SVG liquid wave */}
          <g clipPath={`url(#${clipId})`}>
            <motion.g
              initial={{ y: 170 }}
              animate={{ y: liquidTopY }}
              transition={{ type: "spring", stiffness: 95, damping: 18 }}
            >
              <g className="dwl-gauge-wave-back">
                <path
                  d="M0 10 Q 40 0, 80 10 T 160 10 T 240 10 T 320 10 T 400 10 V 210 H 0 Z"
                  fill={isDeficit ? "#F97316" : "#38A3E0"}
                  fillOpacity="0.26"
                />
              </g>
              <g className="dwl-gauge-wave-front">
                <path
                  d="M0 12 Q 40 22, 80 12 T 160 12 T 240 12 T 320 12 T 400 12 V 210 H 0 Z"
                  fill={`url(#${gradId})`}
                />
              </g>
            </motion.g>
          </g>
        </svg>

        {/* Centered Playfair + Monospace Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className="font-mono-tabular text-[9px] uppercase tracking-[0.18em] text-[#D9BA8C]/85">
            Valve Runtime
          </span>
          <div className="mt-0.5 flex items-baseline justify-center gap-1">
            <span
              className={`font-editorial text-4xl font-bold tracking-tight tabular-nums ${
                isDeficit ? "text-[#FDBA74]" : "text-[#F5F2EA]"
              }`}
            >
              <AnimatedNumber value={runtimeMinutes} />
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-[#D9BA8C]">
              min
            </span>
          </div>

          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#D9BA8C]/35 bg-[#0A1B16]/85 px-2.5 py-0.5">
            <Droplets
              className={`h-3 w-3 ${
                isDeficit ? "text-[#F97316]" : "text-[#38A3E0]"
              }`}
            />
            <span className="font-mono-tabular text-xs font-bold text-[#F5F2EA]">
              <AnimatedNumber value={grossLitresPerTree} /> L / palm
            </span>
          </div>

          <span className="mt-1.5 text-[10px] font-medium text-[#B6C7BF]">
            {summaryLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const {
    weather,
    authUser,
    operationalFarms,
    testerFarms,
    activeFarm,
    palmCount,
    mode,
    salinity,
    season,
    hoseLitresPerMin,
    pumpKw,
    energySource,
    pumpSavings,
    language,
    testWhatsAppNumber,
    calc,
    ocrLogs,
    selectFarm,
    updateParams,
    appendChatMessages,
    recordMeterOcr,
  } = useAppState();

  const [showPilotModal, setShowPilotModal] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const [dispatchSentToast, setDispatchSentToast] = useState<string | null>(
    null
  );

  const salinityPlainLabel =
    SALINITY_OPTIONS.find((opt) => opt.id === salinity)?.plainLabel ??
    "High Salinity · +Salt Flush";
  const seasonPlainLabel = season === "winter" ? "Winter Mode" : "Peak Summer";
  const modeEfficiencyLabel = `${calc.modeConfig.efficiencyPct}% ${IRRIGATION_MODES[mode].label} Efficiency`;

  const dailyMsg = useMemo(() => {
    return formatDailyPushMessage({
      farmName: activeFarm.name,
      palmCount,
      mode,
      salinity,
      language,
      calc,
      et0: weather.et0,
      tempMax: weather.tempMax,
    });
  }, [
    activeFarm.name,
    palmCount,
    mode,
    salinity,
    language,
    calc,
    weather.et0,
    weather.tempMax,
  ]);

  const dailyWhatsAppUrl = useMemo(
    () => buildWaMeLink(dailyMsg.text, testWhatsAppNumber),
    [dailyMsg.text, testWhatsAppNumber]
  );

  const latestRegisterM3 = ocrLogs[0]?.registerM3 ?? activeFarm.baseRegisterM3;

  const barMaxLitres = Math.max(
    BASELINE_LITRES_PER_TREE,
    calc.grossLitresPerTree
  );
  const faoScaleX = Math.max(
    0.08,
    Math.min(1, calc.grossLitresPerTree / barMaxLitres)
  );
  const baselineScaleX = Math.max(
    0.08,
    Math.min(1, BASELINE_LITRES_PER_TREE / barMaxLitres)
  );

  function handleSimulateDispatch() {
    const nextReg = Number(
      (latestRegisterM3 + Number((calc.totalDailyLitres / 1000).toFixed(1))).toFixed(1)
    );
    appendChatMessages([
      {
        id: `sim-push-${Date.now()}`,
        sender: "assistant",
        senderLabel: "Dhafra Water Ledger (06:00 Dispatch)",
        timestamp: "06:00",
        dir: dailyMsg.dir,
        text: dailyMsg.text,
      },
    ]);
    recordMeterOcr({
      registerM3: nextReg,
      pumpedLitresToday: calc.totalDailyLitres,
      savedLitresToday: calc.dailySavedLitres,
      source: "Manual Simulator",
      confidencePct: 99.4,
    });
    setDispatchSentToast(
      `06:00 ${language.toUpperCase()} dispatch queued · Odometer synced to ${nextReg.toFixed(1)} m³`
    );
  }

  return (
    <PageTransition className="space-y-7">
      {/* 1. Editorial Survey Masthead */}
      <header className="space-y-4 border-b border-[var(--hairline)] pb-4">
        {/* Live Monospace Telemetry Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#157347] dark:bg-[#34D399]" />
            <span>
              23.13°N · 53.78°E · LIWA AQUIFER · ET₀ {weather.et0.toFixed(1)}{" "}
              mm/d
            </span>
          </span>
          <span className="rounded-sm border border-dashed border-[#14362B]/45 px-2 py-0.5 text-[10px] font-semibold text-[#14362B] dark:border-[#DEC298]/45 dark:text-[#DEC298]">
            ZERO-HARDWARE · FAO-56
          </span>
        </div>

        {/* Active Farm Headline (no duplicate brand H1 below navbar) */}
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              {activeFarm.name}
            </h1>
            <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
              {palmCount.toLocaleString()} palms
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {authUser && (
              <span className="rounded-full border border-[#14362B]/30 bg-[#14362B]/10 px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#14362B] dark:border-[#DEC298]/40 dark:bg-[#DEC298]/15 dark:text-[#DEC298]">
                {authUser.role === "admin"
                  ? "Super Admin · All Farms"
                  : `Owner · ${activeFarm.shortName}`}
              </span>
            )}
            <p className="font-mono-tabular text-xs text-[var(--ink-secondary)]">
              {activeFarm.location} · {weather.tempMax.toFixed(1)}°C
            </p>
          </div>
        </div>

        {/* Underline Farm Selector + 2 Real Pilot Testers Pill */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div
            role="tablist"
            aria-label="Select Al Dhafra date palm farm"
            className="flex items-center gap-6 overflow-x-auto pb-px"
          >
            {operationalFarms.map((farm) => {
              const isActive = farm.id === activeFarm.id;
              return (
                <button
                  key={farm.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectFarm(farm.id)}
                  className={`relative shrink-0 pb-2 text-xs transition-colors sm:text-sm ${
                    isActive
                      ? "font-semibold text-[#14362B] dark:text-[#DEC298]"
                      : "font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="whitespace-nowrap">
                    {farm.shortName} ({farm.palmCount})
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="hydrology-farm-underline"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#14362B] dark:bg-[#DEC298]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowPilotModal(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#157347]/40 bg-[#157347]/10 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#157347] transition-colors hover:bg-[#157347]/15 dark:border-[#34D399]/40 dark:bg-[#34D399]/15 dark:text-[#34D399]"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>{Math.max(2, testerFarms.length)} Outside Testers</span>
          </button>
        </div>
      </header>

      {/* 2. Asymmetric 5/7 Hydrological Atelier Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* LEFT 5 COLS: Deep Oasis-Emerald Focal Instrument Console */}
        <section
          aria-label="Oasis Hydrology Instrument Console"
          className="oasis-console instrument-crosshair overflow-hidden rounded-[24px] lg:col-span-5"
        >
          {/* 6px Falaj Ribbon */}
          <div aria-hidden="true" className="falaj-ribbon" />

          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#D9BA8C]">
                  {activeFarm.shortName}
                </p>
                <h2 className="mt-0.5 font-editorial text-lg font-semibold text-[#F5F2EA]">
                  Valve &amp; Salinity Console
                </h2>
              </div>
              <span
                className={`rounded-sm border px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider ${
                  calc.peakSummerDeficitWarning
                    ? "border-[#F97316]/60 bg-[#F97316]/20 text-[#FDBA74]"
                    : "border-[#38A3E0]/50 bg-[#38A3E0]/15 text-[#BAE6FD]"
                }`}
              >
                {calc.peakSummerDeficitWarning
                  ? `+${calc.grossLitresPerTree - BASELINE_LITRES_PER_TREE}L Deficit`
                  : `−${calc.savingsPct}% vs Flood`}
              </span>
            </div>

            {/* Animated Circular SVG Gauge */}
            <WaterAllocationGauge
              grossLitresPerTree={calc.grossLitresPerTree}
              runtimeMinutes={calc.runtimeMinutes}
              summaryLabel={`${calc.modeConfig.efficiencyPct}% ${IRRIGATION_MODES[mode].label} · ${seasonPlainLabel}`}
              isDeficit={calc.peakSummerDeficitWarning}
            />

            {/* Tactile Dark-Console Hardware Switches */}
            <div className="space-y-3.5 border-t border-[#D9BA8C]/20 pt-4">
              {/* Delivery Mode */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-wider text-[#B6C7BF]">
                  <span>Delivery Mode</span>
                  <span className="text-[#D9BA8C]">
                    {modeEfficiencyLabel}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Delivery mode"
                  className="grid grid-cols-4 gap-1 rounded-xl bg-[#07130F]/80 p-1 ring-1 ring-[#D9BA8C]/20"
                >
                  {MODE_OPTIONS.map((opt) => {
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() =>
                          updateParams({
                            mode: opt.id,
                            emitterFlowLphPerTree: null,
                          })
                        }
                        className={`rounded-lg px-2 py-1.5 text-center transition-colors ${
                          active
                            ? "bg-[#184A3B] text-[#F5F2EA] ring-1 ring-[#D9BA8C]/60"
                            : "text-[#9FB5AC] hover:text-[#F5F2EA]"
                        }`}
                      >
                        <span className="block text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span className="block font-mono-tabular text-[9px] text-[#D9BA8C]">
                          {opt.eff}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {mode === "hose" && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#38A3E0]/35 bg-[#07130F]/90 px-3 py-2 text-xs text-[#F5F2EA]">
                    <label
                      htmlFor="hose-lpm-input"
                      className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#B6C7BF]"
                    >
                      Hose flow (L/min)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="hose-lpm-input"
                        type="number"
                        min={1}
                        max={60}
                        value={hoseLitresPerMin}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 1 && v <= 60) {
                            updateParams({ hoseLitresPerMin: v });
                          }
                        }}
                        className="w-16 rounded-md border border-[#D9BA8C]/40 bg-[#0F241D] px-2 py-1 text-right font-mono-tabular text-xs font-semibold text-[#F5F2EA]"
                      />
                      <span className="font-mono-tabular text-[10px] text-[#38A3E0]">
                        {calc.runtimeMinutes} min ≈ {calc.runtimeMinutes * hoseLitresPerMin} L
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#D9BA8C]/20 bg-[#07130F]/65 px-3 py-1.5">
                  <label
                    htmlFor="console-plant-count"
                    className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#B6C7BF]"
                  >
                    Plants / Palms (min 1)
                  </label>
                  <input
                    id="console-plant-count"
                    type="number"
                    min={1}
                    max={10000}
                    value={palmCount}
                    onChange={(e) => {
                      const v = Number.parseInt(e.target.value, 10);
                      if (Number.isFinite(v) && v >= 1 && v <= 10000) {
                        updateParams({ palmCount: v });
                      }
                    }}
                    className="w-20 rounded-md border border-[#D9BA8C]/35 bg-[#0F241D] px-2 py-1 text-right font-mono-tabular text-xs font-semibold text-[#F5F2EA]"
                  />
                </div>
              </div>

              {/* Water Saltiness */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-wider text-[#B6C7BF]">
                  <span>Water Saltiness</span>
                  <span className="text-[#38A3E0]">
                    {salinityPlainLabel}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Groundwater salinity"
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#07130F]/80 p-1 ring-1 ring-[#D9BA8C]/20 sm:grid-cols-4"
                >
                  {SALINITY_OPTIONS.map((opt) => {
                    const active = salinity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => updateParams({ salinity: opt.id })}
                        className={`rounded-lg px-2 py-1.5 text-center transition-colors ${
                          active
                            ? "bg-[#1D6FA5] text-white ring-1 ring-[#38A3E0]"
                            : "text-[#9FB5AC] hover:text-[#F5F2EA]"
                        }`}
                      >
                        <span className="block text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span className="block font-mono-tabular text-[9px] opacity-85">
                          {opt.flush}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Season Calibration */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-wider text-[#B6C7BF]">
                  <span>Season</span>
                  <span className="text-[#D9BA8C]">
                    {seasonPlainLabel}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Season calibration"
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#07130F]/80 p-1 ring-1 ring-[#D9BA8C]/20"
                >
                  {SEASON_OPTIONS.map((opt) => {
                    const active = season === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => updateParams({ season: opt.id })}
                        className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#D9BA8C]/20 text-[#F5F2EA] ring-1 ring-[#D9BA8C]/70"
                            : "text-[#9FB5AC] hover:text-[#F5F2EA]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT 7 COLS: Open-Air Editorial Hydrology Ledger (Zero Nested White Boxes) */}
        <div className="space-y-8 lg:col-span-7">
          {/* Top Hairline Band: Mechanical Borehole Odometer Drum + Next Salt Flush */}
          <section className="grid grid-cols-1 gap-6 border-b border-[var(--hairline)] pb-6 sm:grid-cols-12 sm:items-center">
            <div className="space-y-2 sm:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  Borehole Meter · {activeFarm.meterId}
                </p>
                <Link
                  href="/meter"
                  className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#1D6FA5] hover:underline dark:text-[#38A3E0]"
                >
                  Log Photo →
                </Link>
              </div>
              <div className="flex items-center gap-2.5">
                <div
                  className="odometer-drum"
                  role="img"
                  aria-label={`Borehole meter reading ${latestRegisterM3.toFixed(1)} cubic metres`}
                >
                  {latestRegisterM3
                    .toFixed(1)
                    .padStart(7, "0")
                    .replace(".", "")
                    .split("")
                    .map((digit, i, arr) => (
                      <span
                        key={i}
                        className={`odometer-digit ${
                          i === arr.length - 1 ? "odometer-digit-decimal" : ""
                        }`}
                      >
                        {digit}
                      </span>
                    ))}
                </div>
                <span className="font-mono-tabular text-sm font-bold text-[var(--ink-secondary)]">
                  m³
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Simulated weekly register · Red cell indicates 0.1 m³ tenths
              </p>
            </div>

            <div className="sm:col-span-5 sm:border-l sm:border-[var(--hairline)] sm:pl-6">
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Next Salt Flush
              </p>
              <p className="mt-1 font-editorial text-2xl font-bold text-[#14362B] dark:text-[#DEC298]">
                {calc.nextFlushDate}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
                {SALINITY_TIERS[salinity].shortTier} ·{" "}
                {IRRIGATION_MODES[mode].label}
              </p>
            </div>
          </section>

          {/* Middle Hairline Band: FAO-56 vs 300 L Baseline + 3 Open-Air Top-Rule KPI Columns */}
          <section className="space-y-5 border-b border-[var(--hairline)] pb-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#1D6FA5] dark:text-[#38A3E0]">
                  {salinityPlainLabel} · {seasonPlainLabel}
                </p>
                <h2 className="mt-0.5 font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                  Today&apos;s Water Target vs. 300 L Flood Baseline
                </h2>
              </div>
              <Link
                href="/ledger"
                className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#14362B] hover:underline dark:text-[#DEC298]"
              >
                30d MRV →
              </Link>
            </div>

            {/* Animated Comparison Bars */}
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    Recommended ({modeEfficiencyLabel} · {salinityPlainLabel})
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      calc.peakSummerDeficitWarning
                        ? "text-[#C2410C] dark:text-[#F97316]"
                        : "text-[#1D6FA5] dark:text-[#38A3E0]"
                    }`}
                  >
                    <AnimatedNumber value={calc.grossLitresPerTree} /> L/palm
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-raised)]">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: faoScaleX }}
                    transition={{ type: "spring", stiffness: 220, damping: 26 }}
                    style={{ transformOrigin: "left center" }}
                    className={`h-full w-full rounded-full ${
                      calc.peakSummerDeficitWarning
                        ? "bg-gradient-to-r from-[#C2410C] to-[#F97316]"
                        : "bg-gradient-to-r from-[#14362B] via-[#1D6FA5] to-[#38A3E0]"
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">
                    Traditional Flood Baseline
                  </span>
                  <span className="font-mono-tabular font-semibold text-[var(--ink-secondary)]">
                    {BASELINE_LITRES_PER_TREE} L/palm
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-raised)]">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: baselineScaleX }}
                    transition={{ type: "spring", stiffness: 220, damping: 26 }}
                    style={{ transformOrigin: "left center" }}
                    className="h-full w-full rounded-full bg-[#C4A47C]/70 dark:bg-[#DEC298]/55"
                  />
                </div>
              </div>
            </div>

            {/* Collapsible Agronomy & EAD Formula (keeps Today view plain-language for farmers) */}
            <div>
              <button
                type="button"
                aria-expanded={showFormula}
                onClick={() => setShowFormula((v) => !v)}
                className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[#14362B] dark:hover:text-[#DEC298] transition-colors"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    showFormula ? "rotate-180" : ""
                  }`}
                />
                <span>Agronomy &amp; EAD Formula</span>
              </button>
              <AnimatePresence initial={false}>
                {showFormula && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-3 font-mono-tabular text-[11px] text-[var(--ink-secondary)] sm:grid-cols-4">
                      <div>
                        <span className="block text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                          FAO-56 Crop
                        </span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          ET₀ {weather.et0.toFixed(1)} · Kc {calc.kc.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                          Ayers &amp; Westcot
                        </span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {salinity === "tap" ? "Tap water (no extra salt flush)" : `+${calc.salinityConfig.extraWaterPct}% extra water to flush salt (1/(1−${calc.salinityConfig.leachingFraction.toFixed(2)}))`}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                          Emitter Flow
                        </span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          @{calc.effectiveFlowLphPerTree} L/hr
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                          Salinity EC
                        </span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {calc.salinityConfig.ecRange}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Peak Summer Deficit Alert */}
            <AnimatePresence initial={false}>
              {calc.peakSummerDeficitWarning && (
                <motion.div
                  key="peak-summer-alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: MOTION_EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#C2410C]/45 bg-[#C2410C]/10 p-3 text-xs text-[#9A3412] dark:border-[#F97316]/45 dark:bg-[#F97316]/15 dark:text-[#FDBA74]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      <strong>Peak Summer Deficit Warning:</strong>{" "}
                      {calc.grossLitresPerTree} L/palm exceeds 300 L baseline
                      under {calc.salinityConfig.leachingPct}% salt leaching —
                      no artificial 295 L cap applied.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 3 Open-Air Top-Rule KPI Columns */}
            <div className="grid grid-cols-1 gap-5 pt-2 sm:grid-cols-3">
              <div className="border-t-2 border-[#1D6FA5] pt-3 dark:border-[#38A3E0]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Daily Water Saved
                </p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#1D6FA5] dark:text-[#38A3E0] tabular-nums">
                  <AnimatedNumber value={calc.dailySavedLitres} />{" "}
                  <span className="font-mono-tabular text-xs font-semibold">
                    L
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  {palmCount.toLocaleString()} palms ·{" "}
                  {calc.dailySavedRuntimeMinutes} min less pumping
                </p>
              </div>

              <div className="border-t-2 border-[#157347] pt-3 dark:border-[#34D399]">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Farmer Pump ROI
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Pump energy source"
                    className="inline-flex items-center rounded-md border border-[var(--hairline)] bg-[var(--surface-subtle)] p-0.5 text-[10px] font-semibold"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={energySource === "electric"}
                      onClick={() => updateParams({ energySource: "electric" })}
                      className={`rounded px-1.5 py-0.5 transition-colors ${
                        energySource === "electric"
                          ? "bg-[#157347] text-white dark:bg-[#34D399] dark:text-[#0A1310]"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Electric
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={energySource === "diesel"}
                      onClick={() => updateParams({ energySource: "diesel" })}
                      className={`rounded px-1.5 py-0.5 transition-colors ${
                        energySource === "diesel"
                          ? "bg-[#157347] text-white dark:bg-[#34D399] dark:text-[#0A1310]"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Diesel
                    </button>
                  </div>
                </div>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#157347] dark:text-[#34D399] tabular-nums">
                  AED <AnimatedNumber value={pumpSavings.annualSavingsAed} />
                  <span className="font-mono-tabular text-xs font-semibold">
                    /yr
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  {energySource === "diesel" ? "Diesel pump" : "Electric"} ({pumpKw} kW) · ~AED{" "}
                  {pumpSavings.monthlySavingsAed}/mo + less pump wear
                </p>
              </div>

              <div className="border-t-2 border-[#C4A47C] pt-3 dark:border-[#DEC298]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  EAD / ADAFSA MRV
                </p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[var(--ink-primary)]">
                  Zero IoT
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  Low-cost estimate (no sensors) · Friday meter audits
                </p>
              </div>
            </div>
          </section>

          {/* Bottom Band: Native 4-Language Worker Field Dispatch */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  Worker Field Dispatch (06:00 AM)
                </p>
                <h2 className="mt-0.5 font-editorial text-lg font-semibold text-[var(--ink-primary)]">
                  Native 4-Language WhatsApp Instruction
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Worker language"
                className="flex flex-wrap items-center gap-1"
              >
                {LANG_OPTIONS.map((opt) => {
                  const active = language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => updateParams({ language: opt.id })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? "border-[#14362B] bg-[#14362B] text-[#F5F2EA] dark:border-[#DEC298] dark:bg-[#DEC298] dark:text-[#0A1310]"
                          : "border-[var(--hairline)] bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <span dir={opt.dir} className={opt.dir === "rtl" ? "font-arabic" : ""}>
                        {opt.native}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              dir={dailyMsg.dir}
              className={`rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 text-sm leading-relaxed whitespace-pre-line text-[var(--ink-primary)] ${
                dailyMsg.dir === "rtl" ? "font-arabic text-base" : ""
              }`}
            >
              {parseWhatsAppBoldSegments(dailyMsg.text).map((seg, idx) =>
                seg.bold ? (
                  <strong key={idx} className="font-semibold text-[var(--ink-primary)]">
                    {seg.text}
                  </strong>
                ) : (
                  <span key={idx}>{seg.text}</span>
                )
              )}
            </div>

            {dispatchSentToast && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-[#157347]/35 bg-[#157347]/10 px-3.5 py-2 text-xs font-medium text-[#157347] dark:text-[#34D399]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{dispatchSentToast}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleSimulateDispatch}
                className="dwl-btn dwl-btn-primary !min-h-[46px] flex-1 !text-sm"
              >
                <Send className="h-4 w-4 text-[#DEC298]" />
                <span>Simulate 6:00 AM Dispatch</span>
              </button>
              <a
                href={dailyWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dwl-btn dwl-btn-secondary !min-h-[46px] !text-sm"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Open in WhatsApp</span>
              </a>
            </div>
          </section>
        </div>
      </div>

      {/* Real Pilot Testers Modal */}
      <AnimatePresence>
        {showPilotModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            onClick={() => setShowPilotModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="emblem-card w-full max-w-lg overflow-hidden rounded-2xl"
            >
              <div aria-hidden="true" className="falaj-ribbon" />
              <div className="space-y-4 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#157347] dark:text-[#34D399]">
                      data_source: real · Verified UAE Usability Log
                    </p>
                    <h2 className="mt-0.5 font-editorial text-xl font-bold text-[var(--ink-primary)]">
                      Outside Tester Log (2 Testers)
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close real pilot testers modal"
                    onClick={() => setShowPilotModal(false)}
                    className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Two household gardeners outside our team tried the web demo.
                  They are not date farmers, and no Al Dhafra field trials have
                  been done yet. Their entries are kept out of the date-palm
                  calculator.
                </p>

                <div className="space-y-2.5">
                  {testerFarms.map((tester) => {
                    const isT1 = tester.id === "tester-balcony-1";
                    return (
                      <div
                        key={tester.id}
                        className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-3.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[var(--ink-primary)]">
                            {tester.shortName}
                          </p>
                          <span className="font-mono-tabular text-[11px] font-semibold text-[#157347] dark:text-[#34D399]">
                            {isT1 ? "14 potted plants" : "22 plants"}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          {isT1
                            ? "Watering can + basic drip every 2 days. Understood daily allocation & duration; advice to use less water made them rethink usage."
                            : "Hose watering every morning (4–5 min). Liked WhatsApp reminder flow; flagged need for tap-water mode & plain-language labels."}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Link
                    href="/farms#real-pilot-log"
                    onClick={() => setShowPilotModal(false)}
                    className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-[#1D6FA5] hover:underline dark:text-[#38A3E0]"
                  >
                    <span>Open Full Pilot Log on /farms</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowPilotModal(false)}
                    className="dwl-btn dwl-btn-secondary !min-h-[36px] !text-xs"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
