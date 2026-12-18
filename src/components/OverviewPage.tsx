"use client";

import { useId, useMemo } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarClock,
  Camera,
  CloudSun,
  Droplets,
  ExternalLink,
  MapPin,
  MessageSquare,
  SlidersHorizontal,
  Thermometer,
  Trees,
  Wind,
  Zap,
} from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { EmblemChip } from "./EmblemUI";
import {
  MOTION_EASE,
  PageTransition,
  SlidingTabPill,
  StaggerItem,
  StaggerList,
} from "./MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";
import {
  BASELINE_LITRES_PER_TREE,
  DEFAULT_UAE_AGRI_TARIFF_AED,
  DEFAULT_UAE_DIESEL_AED,
  IRRIGATION_MODES,
  IrrigationMode,
  SALINITY_TIERS,
  SEASON_CONFIG,
  SalinityTier,
  SeasonMode,
  calculateIrrigation,
} from "@/lib/irrigation";
import { buildWaMeLink, formatDailyPushMessage } from "@/lib/messages";

const MENU_TILES = [
  {
    href: "/ledger",
    title: "Water Savings",
    subtitle: "30-day ledger & MRV",
    icon: BarChart3,
    accentClass:
      "bg-[#1D6FA5]/12 text-[#1D6FA5] dark:bg-[#2E93D6]/18 dark:text-[#2E93D6]",
  },
  {
    href: "/meter",
    title: "Meter Photo",
    subtitle: "Friday meter OCR log",
    icon: Camera,
    accentClass:
      "bg-[#157347]/12 text-[#157347] dark:bg-[#34D399]/18 dark:text-[#34D399]",
  },
  {
    href: "/sos",
    title: "Valve SOS",
    subtitle: "Broken valve & Liwa parts",
    icon: AlertOctagon,
    accentClass:
      "bg-[#C2410C]/12 text-[#C2410C] dark:bg-[#F97316]/20 dark:text-[#F97316]",
  },
  {
    href: "/whatsapp",
    title: "WhatsApp",
    subtitle: "4-language live simulator",
    icon: MessageSquare,
    accentClass:
      "bg-[#14362B]/10 text-[#14362B] dark:bg-[#DEC298]/15 dark:text-[#DEC298]",
  },
  {
    href: "/farms",
    title: "My Farms",
    subtitle: "Switch or register date farm",
    icon: Trees,
    accentClass:
      "bg-[#C4A47C]/20 text-[#9F7C50] dark:bg-[#DEC298]/18 dark:text-[#DEC298]",
  },
];

const MODE_OPTIONS: { id: IrrigationMode; shortLabel: string; eff: string }[] =
  [
    { id: "drip", shortLabel: "Drip", eff: "85%" },
    { id: "bubbler", shortLabel: "Bubbler", eff: "75%" },
    { id: "flood", shortLabel: "Flood", eff: "60%" },
  ];

const SALINITY_OPTIONS: { id: SalinityTier; shortLabel: string; lf: string }[] =
  [
    { id: "low", shortLabel: "Low", lf: "15% LF" },
    { id: "medium", shortLabel: "Medium", lf: "30% LF" },
    { id: "high", shortLabel: "High", lf: "40% LF" },
  ];

interface WaterAllocationGaugeProps {
  grossLitresPerTree: number;
  runtimeMinutes: number;
  effectiveFlowLphPerTree: number;
  leachingPct: number;
  kc: number;
  isDeficit: boolean;
}

function WaterAllocationGauge({
  grossLitresPerTree,
  runtimeMinutes,
  effectiveFlowLphPerTree,
  leachingPct,
  kc,
  isDeficit,
}: WaterAllocationGaugeProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `dwl-gauge-clip-${uid}`;
  const gradId = `dwl-gauge-grad-${uid}`;
  const ringGradId = `dwl-ring-grad-${uid}`;

  // Ring geometry
  const radius = 98;
  const circumference = 2 * Math.PI * radius;

  // Fill ratio relative to 360 L/palm visual ceiling (clamped 16%–92% for aesthetic wave motion)
  const fillRatio = Math.max(0.16, Math.min(0.92, grossLitresPerTree / 360));
  const ringRatio = Math.max(0.08, Math.min(1, runtimeMinutes / 180));
  const targetDashOffset = circumference * (1 - ringRatio);

  // Liquid vertical translation inside the 220x220 SVG (inner circle y: 26..194, height 168)
  const liquidTopY = 194 - fillRatio * 168;

  return (
    <div className="relative mx-auto flex w-full max-w-[244px] flex-col items-center">
      <div className="relative h-[228px] w-[228px]">
        <svg
          viewBox="0 0 220 220"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`Water allocation gauge: ${grossLitresPerTree} litres per palm per day, ${runtimeMinutes} minutes valve runtime`}
        >
          <defs>
            <clipPath id={clipId}>
              <circle cx="110" cy="110" r="84" />
            </clipPath>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={isDeficit ? "#EA580C" : "#2E93D6"}
                stopOpacity="0.42"
              />
              <stop
                offset="100%"
                stopColor={isDeficit ? "#9A3412" : "#14362B"}
                stopOpacity="0.62"
              />
            </linearGradient>
            <linearGradient id={ringGradId} x1="0" y1="0" x2="1" y2="1">
              <stop
                offset="0%"
                stopColor={isDeficit ? "#F97316" : "#2E93D6"}
              />
              <stop
                offset="55%"
                stopColor={isDeficit ? "#C2410C" : "#1D6FA5"}
              />
              <stop offset="100%" stopColor="#DEC298" />
            </linearGradient>
          </defs>

          {/* Outer hairline ring */}
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke="var(--hairline-subtle)"
            strokeWidth="8"
          />

          {/* Animated glowing SVG countdown ring */}
          <motion.circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={`url(#${ringGradId})`}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetDashOffset }}
            transition={{ type: "spring", stiffness: 120, damping: 22 }}
            transform="rotate(-90 110 110)"
            style={{
              filter: isDeficit
                ? "drop-shadow(0 0 6px rgba(234, 88, 12, 0.45))"
                : "drop-shadow(0 0 6px rgba(46, 147, 214, 0.42))",
            }}
          />

          {/* Inner vessel background */}
          <circle
            cx="110"
            cy="110"
            r="84"
            fill="var(--surface-subtle)"
            stroke="var(--hairline)"
            strokeWidth="1.25"
          />

          {/* Clipped Animated Liquid Wave Fill */}
          <g clipPath={`url(#${clipId})`}>
            <motion.g
              initial={{ y: 170 }}
              animate={{ y: liquidTopY }}
              transition={{ type: "spring", stiffness: 95, damping: 18 }}
            >
              {/* Back slower wave */}
              <g className="dwl-gauge-wave-back">
                <path
                  d="M0 10 Q 40 0, 80 10 T 160 10 T 240 10 T 320 10 T 400 10 V 210 H 0 Z"
                  fill={isDeficit ? "#F97316" : "#2E93D6"}
                  fillOpacity="0.24"
                />
              </g>
              {/* Front primary wave */}
              <g className="dwl-gauge-wave-front">
                <path
                  d="M0 12 Q 40 22, 80 12 T 160 12 T 240 12 T 320 12 T 400 12 V 210 H 0 Z"
                  fill={`url(#${gradId})`}
                />
              </g>
            </motion.g>
          </g>
        </svg>

        {/* Centered Live Readout Overlay */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-5">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
            Valve Runtime
          </span>
          <div className="mt-0.5 flex items-baseline justify-center gap-1">
            <span
              className={`text-4xl font-bold tracking-tight tabular-nums ${
                isDeficit
                  ? "text-[#C2410C] dark:text-[#F97316]"
                  : "text-[#14362B] dark:text-[#F3F6F4]"
              }`}
            >
              <AnimatedNumber value={runtimeMinutes} />
            </span>
            <span className="text-sm font-semibold text-[var(--ink-secondary)]">
              min
            </span>
          </div>

          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)]/92 px-2.5 py-0.5 shadow-xs backdrop-blur-xs">
            <Droplets
              className={`h-3 w-3 ${
                isDeficit
                  ? "text-[#C2410C] dark:text-[#F97316]"
                  : "text-[#1D6FA5] dark:text-[#2E93D6]"
              }`}
            />
            <span className="font-mono-tabular text-xs font-bold text-[var(--ink-primary)]">
              <AnimatedNumber value={grossLitresPerTree} /> L/palm
            </span>
          </div>

          <span className="mt-1.5 font-mono-tabular text-[10px] font-medium text-[var(--ink-secondary)]">
            @{effectiveFlowLphPerTree} L/hr · LF {leachingPct}% · Kc{" "}
            {kc.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
}

interface ForecastSparklineProps {
  points: {
    label: string;
    et0: number;
    litresPerPalm: number;
  }[];
  isDeficit: boolean;
}

function ForecastSparkline({ points, isDeficit }: ForecastSparklineProps) {
  const uid = useId().replace(/:/g, "");
  const areaGradId = `dwl-spark-area-${uid}`;
  const width = 320;
  const height = 76;
  const padX = 14;
  const padY = 12;

  const values = points.map((p) => p.litresPerPalm);
  const minVal = Math.min(...values) - 8;
  const maxVal = Math.max(...values) + 8;
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((pt, i) => {
    const x =
      points.length > 1
        ? padX + (i / (points.length - 1)) * (width - padX * 2)
        : width / 2;
    const y =
      height - padY - ((pt.litresPerPalm - minVal) / span) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`
      : "";

  const strokeColor = isDeficit ? "#EA580C" : "#1D6FA5";

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[78px] w-full overflow-visible"
        role="img"
        aria-label="7-day Liwa ET0 and date palm water allocation trend"
      >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Subtle mid gridline */}
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="var(--hairline-subtle)"
          strokeDasharray="3 4"
          strokeWidth="1"
        />

        {/* Area fill */}
        <motion.path
          d={areaPath}
          fill={`url(#${areaGradId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease: MOTION_EASE }}
        />

        {/* Animated stroke path (pathLength 0 -> 1) */}
        <motion.path
          key={linePath}
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.3 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.72, ease: MOTION_EASE }}
        />

        {/* Data dots */}
        {coords.map((c, idx) => (
          <motion.g
            key={`${c.label}-${idx}`}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              delay: 0.12 + idx * 0.045,
              duration: 0.24,
              ease: MOTION_EASE,
            }}
            style={{ transformOrigin: `${c.x}px ${c.y}px` }}
          >
            <circle
              cx={c.x}
              cy={c.y}
              r={idx === 0 ? 4.2 : 3}
              fill="var(--surface)"
              stroke={idx === 0 ? "#C4A47C" : strokeColor}
              strokeWidth="2"
            />
          </motion.g>
        ))}
      </svg>

      {/* Compact day labels + L/palm */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {coords.map((c, idx) => (
          <div key={`${c.label}-lbl-${idx}`} className="min-w-0">
            <p className="truncate text-[10px] font-medium text-[var(--ink-muted)]">
              {c.label}
            </p>
            <p className="font-mono-tabular text-[10px] font-semibold text-[var(--ink-primary)]">
              {c.litresPerPalm}L
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const {
    weather,
    operationalFarms,
    activeFarm,
    palmCount,
    mode,
    salinity,
    season,
    emitterFlowLphPerTree,
    pumpKw,
    energySource,
    pumpSavings,
    language,
    testWhatsAppNumber,
    calc,
    valveStatus,
    selectFarm,
    updateParams,
  } = useAppState();

  const dailyWhatsAppUrl = useMemo(() => {
    const dailyMsg = formatDailyPushMessage({
      farmName: activeFarm.name,
      palmCount,
      mode,
      salinity,
      language,
      calc,
      et0: weather.et0,
      tempMax: weather.tempMax,
    });
    return buildWaMeLink(dailyMsg.text, testWhatsAppNumber);
  }, [
    activeFarm.name,
    palmCount,
    mode,
    salinity,
    language,
    calc,
    weather.et0,
    weather.tempMax,
    testWhatsAppNumber,
  ]);

  // 7-day forecast points computed through the real FAO-56 agronomy engine (1/(1-LF), no 295 L cap)
  const forecastPoints = useMemo(() => {
    const raw =
      weather.forecast && weather.forecast.length >= 7
        ? weather.forecast.slice(0, 7)
        : Array.from({ length: 7 }, (_, i) => ({
            date: i === 0 ? "Today" : `D+${i}`,
            et0: weather.et0,
            tempMax: weather.tempMax,
          }));

    return raw.map((day, idx) => {
      const dayCalc = calculateIrrigation({
        et0: day.et0,
        palmCount,
        mode,
        salinity,
        season,
        emitterFlowLphPerTree,
      });
      let label = idx === 0 ? "Today" : `D+${idx}`;
      if (idx > 0 && /^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
        const dt = new Date(`${day.date}T00:00:00`);
        if (!Number.isNaN(dt.getTime())) {
          label = dt.toLocaleDateString("en-US", { weekday: "short" });
        }
      }
      return {
        label,
        et0: day.et0,
        litresPerPalm: dayCalc.grossLitresPerTree,
      };
    });
  }, [
    weather.forecast,
    weather.et0,
    weather.tempMax,
    palmCount,
    mode,
    salinity,
    season,
    emitterFlowLphPerTree,
  ]);

  // Comparison bar ratios (normalized against max(300, grossLitresPerTree) so peak summer > 300 L renders proportionally)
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

  // Derived Liwa arid humidity estimate for the weather strip (grounded in Liwa desert climatology)
  const desertHumidityPct = Math.max(
    14,
    Math.min(58, Math.round(52 - weather.et0 * 4.8))
  );

  return (
    <PageTransition className="space-y-6">
      {/* Top Hydrological Command Header + Segmented Farm Selector Pills */}
      <section className="emblem-card instrument-crosshair rounded-3xl p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline-subtle)] pb-2.5 font-mono-tabular text-[10px] tracking-widest uppercase text-[var(--ink-muted)]">
          <span>
            23.13°N · 53.78°E · LIWA AQUIFER ·{" "}
            <span className={weather.source === "live" ? "text-[#157347] dark:text-[#34D399] font-semibold" : ""}>
              {weather.source === "live" ? "OPEN-METEO LIVE" : "LIWA CLIMATOLOGY"}
            </span>
          </span>
          <Link
            href="/farms#real-pilot-log"
            className="inline-flex items-center gap-1 rounded-full border border-[#157347]/35 bg-[#157347]/10 px-2.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-[#157347] hover:bg-[#157347]/15 dark:border-[#34D399]/35 dark:bg-[#34D399]/15 dark:text-[#34D399]"
          >
            <span>2 Real Pilot Testers · View Log →</span>
          </Link>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1">
                <MapPin
                  className="h-3.5 w-3.5 text-[#14362B] dark:text-[#DEC298]"
                  strokeWidth={1.9}
                />
                <span>{activeFarm.location}</span>
              </span>
              <span aria-hidden="true" className="text-[var(--ink-muted)]">
                ·
              </span>
              <span className="font-mono-tabular text-[var(--ink-muted)]">
                {palmCount.toLocaleString()} palms ·{" "}
                {IRRIGATION_MODES[mode].label}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                {activeFarm.shortName}
              </h1>
              {activeFarm.dataSource === "real" ? (
                <EmblemChip variant="emerald">Real User</EmblemChip>
              ) : (
                <EmblemChip variant="water">Al Dhafra Demo Farm</EmblemChip>
              )}
              {calc.peakSummerDeficitWarning && (
                <EmblemChip variant="sos">
                  Peak Summer Deficit Warning
                </EmblemChip>
              )}
            </div>

            <p
              lang="ar"
              dir="rtl"
              className="font-arabic text-sm font-semibold text-[#9F7C50] dark:text-[#DEC298]"
            >
              لوحة التحكم المائية اليوم · {palmCount} نخلة ·{" "}
              {SALINITY_TIERS[salinity].shortTier}
            </p>
          </div>

          {/* Segmented Farm Selector Pills with SlidingTabPill */}
          {operationalFarms.length > 1 && (
            <div
              role="tablist"
              aria-label="Switch Al Dhafra farm"
              className="flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1 lg:max-w-md"
            >
              {operationalFarms.map((farm) => {
                const isActive = farm.id === activeFarm.id;
                return (
                  <button
                    key={farm.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => selectFarm(farm.id)}
                    className={`relative min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                      isActive
                        ? "text-[#F3F6F4]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {isActive && (
                      <SlidingTabPill
                        layoutId="overview-farm-pill"
                        className="bg-[var(--primary)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.28)]"
                      />
                    )}
                    <span className="relative z-10 truncate">
                      {farm.shortName}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 5/7 Desktop Hydrological Command Deck Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN (lg:col-span-5): Live Liquid Allocation Gauge + Inline Quick Toggles */}
        <section
          aria-label="Live water allocation gauge and quick controls"
          className="emblem-card rounded-3xl p-5 sm:p-6 space-y-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                Allocation &amp; Valve Gauge
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                FAO-56 × 1/(1−LF) live hydraulic runtime
              </p>
            </div>
            <EmblemChip
              variant={calc.peakSummerDeficitWarning ? "sos" : "water"}
            >
              {calc.peakSummerDeficitWarning
                ? `+${calc.grossLitresPerTree - BASELINE_LITRES_PER_TREE} L Deficit`
                : `−${calc.savingsPct}% vs Flood`}
            </EmblemChip>
          </div>

          {/* Animated SVG Liquid Wave + Glowing Countdown Ring */}
          <WaterAllocationGauge
            grossLitresPerTree={calc.grossLitresPerTree}
            runtimeMinutes={calc.runtimeMinutes}
            effectiveFlowLphPerTree={calc.effectiveFlowLphPerTree}
            leachingPct={calc.salinityConfig.leachingPct}
            kc={calc.kc}
            isDeficit={calc.peakSummerDeficitWarning}
          />

          {/* Inline Quick-Toggle Pills: Irrigation Mode (Drip / Bubbler / Flood) */}
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Irrigation System
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                  Eff. {calc.modeConfig.efficiencyPct}%
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Irrigation mode"
                className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1"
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
                      className={`relative flex min-h-[42px] flex-col items-center justify-center rounded-xl px-2 py-1 text-xs font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                        active
                          ? "text-[#F3F6F4]"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {active && (
                        <SlidingTabPill
                          layoutId="overview-mode-pill"
                          className="bg-[var(--primary)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.28)]"
                        />
                      )}
                      <span className="relative z-10">{opt.shortLabel}</span>
                      <span
                        className={`relative z-10 font-mono-tabular text-[10px] ${
                          active ? "text-[#DEC298]" : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {opt.eff}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inline Quick-Toggle Pills: Groundwater Salinity (Low / Medium / High) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Groundwater Salinity
                </span>
                <span className="font-mono-tabular text-[11px] text-[#9F7C50] dark:text-[#DEC298]">
                  1 / (1 − {calc.salinityConfig.leachingFraction.toFixed(2)})
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Groundwater salinity tier"
                className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1"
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
                      className={`relative flex min-h-[42px] flex-col items-center justify-center rounded-xl px-2 py-1 text-xs font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                        active
                          ? "text-white"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {active && (
                        <SlidingTabPill
                          layoutId="overview-salinity-pill"
                          className="bg-[var(--water)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.3)]"
                        />
                      )}
                      <span className="relative z-10">{opt.shortLabel}</span>
                      <span
                        className={`relative z-10 font-mono-tabular text-[10px] ${
                          active ? "text-[#E6F1F8]" : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {opt.lf}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact FAO-56 Season & Emitter Calibration */}
            <div className="rounded-2xl border border-[var(--hairline-subtle)] bg-[var(--surface-subtle)]/75 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Season (Kc) &amp; Emitter Flow</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="season-select"
                    className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
                  >
                    Season
                  </label>
                  <select
                    id="season-select"
                    value={season}
                    onChange={(e) =>
                      updateParams({ season: e.target.value as SeasonMode })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    {(Object.keys(SEASON_CONFIG) as SeasonMode[]).map((key) => (
                      <option key={key} value={key}>
                        {SEASON_CONFIG[key].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="emitter-flow-input"
                    className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
                  >
                    Flow (L/hr/palm)
                  </label>
                  <input
                    id="emitter-flow-input"
                    type="number"
                    min={20}
                    max={500}
                    step={10}
                    value={
                      emitterFlowLphPerTree ??
                      calc.modeConfig.flowRateLphPerTree
                    }
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      updateParams({
                        emitterFlowLphPerTree:
                          Number.isFinite(val) && val >= 20 && val <= 500
                            ? val
                            : null,
                      });
                    }}
                    className="mt-1 h-9 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-2.5 font-mono-tabular text-xs font-medium text-[var(--ink-primary)]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Compact 4-language worker script preview */}
          <div className="rounded-xl border border-[var(--hairline-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-center font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
            <span className="font-arabic font-semibold text-[#14362B] dark:text-[#DEC298]" dir="rtl" lang="ur">اردو</span>
            <span className="mx-1.5 text-[var(--ink-muted)]">·</span>
            <span className="font-semibold text-[#14362B] dark:text-[#DEC298]" lang="hi">हिन्दी</span>
            <span className="mx-1.5 text-[var(--ink-muted)]">·</span>
            <span className="font-arabic font-semibold text-[#14362B] dark:text-[#DEC298]" dir="rtl" lang="ar">العربية</span>
            <span className="mx-1.5 text-[var(--ink-muted)]">·</span>
            <span className="font-semibold text-[#14362B] dark:text-[#DEC298]">EN</span>
            <span className="ml-2 text-[10px] text-[var(--ink-muted)]">
              — {calc.runtimeMinutes}m · {calc.grossLitresPerTree}L
            </span>
          </div>

          {/* Primary WhatsApp CTA */}
          <a
            href={dailyWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-primary dwl-btn-lg !min-h-[52px] w-full !text-sm sm:!text-base"
          >
            <ExternalLink className="h-4 w-4 shrink-0 text-[#DEC298]" />
            <span>Send Today&apos;s Schedule on WhatsApp</span>
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} />
          </a>
        </section>

        {/* RIGHT COLUMN (lg:col-span-7): Weather Strip, FAO-56 Comparison, 7-Day Sparkline, ROI + MRV, Staggered Tiles */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. Live Liwa ET0 Weather Strip */}
          <StaggerList className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StaggerItem>
              <div className="emblem-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  <Thermometer className="h-3.5 w-3.5 text-[#C2410C] dark:text-[#F97316]" />
                  <span>Liwa Max Temp</span>
                </div>
                <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--ink-primary)]">
                  {weather.tempMax.toFixed(1)}°C
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="emblem-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  <CloudSun className="h-3.5 w-3.5 text-[#1D6FA5] dark:text-[#2E93D6]" />
                  <span>Live ET₀</span>
                </div>
                <p className="mt-1 font-mono-tabular text-lg font-bold text-[#1D6FA5] dark:text-[#2E93D6]">
                  {weather.et0.toFixed(1)}{" "}
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    mm/d
                  </span>
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="emblem-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  <Wind className="h-3.5 w-3.5 text-[#157347] dark:text-[#34D399]" />
                  <span>Arid Humidity</span>
                </div>
                <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--ink-primary)]">
                  {desertHumidityPct}%{" "}
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    RH
                  </span>
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="emblem-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  <CalendarClock className="h-3.5 w-3.5 text-[#9F7C50] dark:text-[#DEC298]" />
                  <span>Next Flush</span>
                </div>
                <p className="mt-1 truncate text-sm font-bold text-[#9F7C50] dark:text-[#DEC298] pt-0.5">
                  {calc.nextFlushDate}
                </p>
              </div>
            </StaggerItem>
          </StaggerList>

          {/* 2. Animated FAO-56 vs. 300 L Baseline Comparison Bar */}
          <section className="emblem-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                  FAO-56 Requirement vs. 300 L Flood Baseline
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Real Ayers &amp; Westcot leaching divisor{" "}
                  <span className="font-mono-tabular">1 / (1 − LF)</span> — no
                  artificial cap
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#157347] dark:text-[#34D399]">
                {calc.peakSummerDeficitWarning
                  ? "Peak Summer Demand"
                  : `${calc.dailySavedLitres.toLocaleString()} L saved / day`}
              </span>
            </div>

            <div className="space-y-3">
              {/* FAO-56 Gross Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    FAO-56 Today ({IRRIGATION_MODES[mode].label} · LF{" "}
                    {calc.salinityConfig.leachingPct}%)
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      calc.peakSummerDeficitWarning
                        ? "text-[#C2410C] dark:text-[#F97316]"
                        : "text-[#1D6FA5] dark:text-[#2E93D6]"
                    }`}
                  >
                    <AnimatedNumber value={calc.grossLitresPerTree} /> L/palm
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] border border-[var(--hairline-subtle)]">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: faoScaleX }}
                    transition={{ type: "spring", stiffness: 220, damping: 26 }}
                    style={{ transformOrigin: "left center" }}
                    className={`h-full w-full rounded-full ${
                      calc.peakSummerDeficitWarning
                        ? "bg-gradient-to-r from-[#C2410C] to-[#F97316]"
                        : "bg-gradient-to-r from-[#14362B] via-[#1D6FA5] to-[#2E93D6]"
                    }`}
                  />
                </div>
              </div>

              {/* 300 L Traditional Flood Baseline Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--ink-secondary)]">
                    Traditional Flood Baseline
                  </span>
                  <span className="font-mono-tabular font-semibold text-[var(--ink-secondary)]">
                    {BASELINE_LITRES_PER_TREE} L/palm
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] border border-[var(--hairline-subtle)]">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: baselineScaleX }}
                    transition={{ type: "spring", stiffness: 220, damping: 26 }}
                    style={{ transformOrigin: "left center" }}
                    className="h-full w-full rounded-full bg-[#C4A47C]/65 dark:bg-[#DEC298]/55"
                  />
                </div>
              </div>
            </div>

            {/* Peak Summer Deficit Warning Banner when gross > 300 L */}
            <AnimatePresence initial={false}>
              {calc.peakSummerDeficitWarning && (
                <motion.div
                  key="peak-summer-deficit"
                  initial={{ opacity: 0, y: -4, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -4, height: 0 }}
                  transition={{ duration: 0.24, ease: MOTION_EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#C2410C]/40 bg-[#C2410C]/10 p-3 text-xs text-[#9A3412] dark:border-[#F97316]/40 dark:bg-[#F97316]/15 dark:text-[#FDBA74]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        Peak Summer Deficit Warning ({calc.grossLitresPerTree}{" "}
                        L/palm &gt; 300 L baseline)
                      </p>
                      <p className="mt-0.5 opacity-90">
                        Under high ET₀ and {calc.salinityConfig.leachingPct}%
                        salt leaching (1 / (1 − LF)), full crop demand exceeds
                        the 300 L/palm flat baseline. Split night/dawn pulses
                        and monitor borehole drawdown.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* 3. Animated 7-Day ET0 / Allocation Forecast Sparkline */}
          <section className="emblem-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                  7-Day Liwa ET₀ &amp; Allocation Trend
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Projected daily L/palm under current mode &amp; salinity
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                {weather.source === "live"
                  ? "Open-Meteo Live"
                  : "Liwa Climatology"}
              </span>
            </div>
            <ForecastSparkline
              points={forecastPoints}
              isDeficit={calc.peakSummerDeficitWarning}
            />
          </section>

          {/* Compact Mechanical Borehole Meter Summary */}
          <div className="emblem-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="min-w-0">
              <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Borehole Meter · {activeFarm.meterId}
              </p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Simulated weekly register reading (m³)
              </p>
            </div>
            <Link href="/meter" className="inline-flex items-center gap-2 hover:opacity-90">
              <span className="odometer-drum odometer-drum-sm" aria-label={`Meter reading ${activeFarm.baseRegisterM3.toFixed(1)} cubic metres`}>
                {activeFarm.baseRegisterM3
                  .toFixed(1)
                  .padStart(7, "0")
                  .replace(".", "")
                  .split("")
                  .map((digit, i, arr) => (
                    <span
                      key={i}
                      className={`odometer-digit ${i === arr.length - 1 ? "odometer-digit-decimal" : ""}`}
                    >
                      {digit}
                    </span>
                  ))}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[var(--ink-secondary)]">m³</span>
            </Link>
          </div>

          {/* 4. Compact Borehole Pump Energy ROI (AED/month) + EAD/ADAFSA Zero-Hardware MRV */}
          <section
            aria-label="Borehole pump ROI and institutional MRV summary"
            className="emblem-card rounded-2xl p-5 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Pump Energy ROI */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#157347]/12 text-[#157347] dark:bg-[#34D399]/18 dark:text-[#34D399]">
                      <Zap className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                      Pump Energy ROI
                    </h2>
                  </div>
                  <EmblemChip variant="emerald">Live Estimate</EmblemChip>
                </div>

                <div className="rounded-xl border border-[var(--hairline-subtle)] bg-[var(--surface-subtle)] p-3">
                  <p className="text-2xl font-bold tracking-tight text-[#157347] dark:text-[#34D399] tabular-nums">
                    AED <AnimatedNumber value={pumpSavings.monthlySavingsAed} />
                    <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                      {" "}
                      / mo
                    </span>
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
                    {pumpSavings.monthlySavedHours} hrs/mo ·{" "}
                    {energySource === "diesel"
                      ? `${pumpSavings.monthlySavedDieselLitres.toLocaleString()} L diesel`
                      : `${pumpSavings.monthlySavedKwh.toLocaleString()} kWh`}{" "}
                    · AED {pumpSavings.annualSavingsAed.toLocaleString()}/yr
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="pump-kw-input"
                      className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
                    >
                      Pump (kW)
                    </label>
                    <input
                      id="pump-kw-input"
                      type="number"
                      min={1}
                      max={250}
                      value={pumpKw}
                      onChange={(e) => {
                        const val = Number.parseFloat(e.target.value);
                        if (Number.isFinite(val) && val >= 1 && val <= 250) {
                          updateParams({ pumpKw: val });
                        }
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] px-2 font-mono-tabular text-xs text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="energy-source-select"
                      className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
                    >
                      Power
                    </label>
                    <select
                      id="energy-source-select"
                      value={energySource}
                      onChange={(e) =>
                        updateParams({
                          energySource: e.target.value as "electric" | "diesel",
                        })
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] px-2 text-xs text-[var(--ink-primary)]"
                    >
                      <option value="electric">
                        Grid (AED {DEFAULT_UAE_AGRI_TARIFF_AED}/kWh)
                      </option>
                      <option value="diesel">
                        Diesel (AED {DEFAULT_UAE_DIESEL_AED.toFixed(2)}/L)
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              {/* EAD / ADAFSA Zero-Hardware MRV */}
              <div className="flex flex-col justify-between space-y-3 sm:border-l sm:border-[var(--hairline-subtle)] sm:pl-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1D6FA5]/12 text-[#1D6FA5] dark:bg-[#2E93D6]/18 dark:text-[#2E93D6]">
                        <Building2 className="h-4 w-4" />
                      </span>
                      <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                        EAD &amp; ADAFSA MRV
                      </h2>
                    </div>
                    <EmblemChip variant="water">Zero-Hardware</EmblemChip>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Friday WhatsApp meter-photo audits deliver regional Liwa
                    aquifer reporting at{" "}
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      &lt;1% the cost of IoT telemetry
                    </strong>{" "}
                    — supporting EAD conservation incentives &amp; ADAFSA
                    subsidy compliance with zero field sensors.
                  </p>
                </div>

                <Link
                  href="/ledger"
                  className="dwl-btn dwl-btn-secondary !min-h-[38px] w-full !text-xs"
                >
                  <span>Open 30-Day MRV Ledger</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </section>

          {/* 5. Staggered Quick-Action Navigation Tiles */}
          <nav aria-label="Farm tools menu">
            <StaggerList className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {MENU_TILES.map((tile, idx) => {
                const Icon = tile.icon;
                const isWide = idx === MENU_TILES.length - 1;
                const isSosActive =
                  tile.href === "/sos" && valveStatus === "sos";

                return (
                  <StaggerItem
                    key={tile.href}
                    className={isWide ? "col-span-2 sm:col-span-2" : ""}
                  >
                    <Link
                      href={tile.href}
                      className={`emblem-card emblem-card-interactive group relative flex h-full rounded-2xl p-4 hover:border-[var(--gold)] ${
                        isWide
                          ? "flex-row items-center gap-3.5"
                          : "flex-col justify-between gap-3"
                      } ${
                        isSosActive
                          ? "!border-[#C2410C]/60 dark:!border-[#F97316]/60"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tile.accentClass}`}
                        >
                          <Icon className="h-5 w-5" strokeWidth={1.85} />
                        </span>

                        {!isWide && isSosActive && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C2410C] dark:bg-[#F97316] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-white">
                            <span
                              aria-hidden="true"
                              className="relative flex h-2 w-2"
                            >
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                            </span>
                            SOS
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {tile.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-[var(--ink-secondary)]">
                          {tile.subtitle}
                        </p>
                      </div>

                      {isWide && (
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5"
                          strokeWidth={1.85}
                        />
                      )}
                    </Link>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          </nav>
        </div>
      </div>
    </PageTransition>
  );
}
