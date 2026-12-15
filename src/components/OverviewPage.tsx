"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowRight,
  BarChart3,
  Camera,
  CloudSun,
  ExternalLink,
  MapPin,
  MessageSquare,
  Trees,
} from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { useAppState } from "@/context/AppStateContext";
import { buildWaMeLink, formatDailyPushMessage } from "@/lib/messages";

const MENU_TILES = [
  {
    href: "/ledger",
    title: "Water Savings",
    subtitle: "30-day ledger & savings",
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
    subtitle: "Messages & live test",
    icon: MessageSquare,
    accentClass:
      "bg-[#14362B]/10 text-[#14362B] dark:bg-[#DEC298]/15 dark:text-[#DEC298]",
  },
  {
    href: "/farms",
    title: "My Farms",
    subtitle: "Switch farm or add a new farm",
    icon: Trees,
    accentClass:
      "bg-[#C4A47C]/20 text-[#9F7C50] dark:bg-[#DEC298]/18 dark:text-[#DEC298]",
  },
];

export default function OverviewPage() {
  const {
    weather,
    activeFarm,
    palmCount,
    mode,
    salinity,
    language,
    testWhatsAppNumber,
    calc,
    valveStatus,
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

  return (
    <div className="space-y-6">
      {/* ONE warm, calm Hero Card for the selected date palm farm */}
      <section className="emblem-card rounded-3xl p-6 sm:p-8 emblem-stage-enter">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--ink-secondary)]">
          <div className="flex items-center gap-1.5">
            <MapPin
              className="h-4 w-4 text-[#14362B] dark:text-[#DEC298]"
              strokeWidth={1.9}
            />
            <span>{activeFarm.location}</span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[var(--ink-muted)]">
            <CloudSun className="h-4 w-4 text-[#1D6FA5] dark:text-[#2E93D6]" />
            <span>Liwa ET₀ {weather.et0.toFixed(1)} mm/d</span>
          </span>
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
          {activeFarm.shortName}
        </h1>
        <p
          lang="ar"
          dir="rtl"
          className="mt-1 font-arabic text-base font-semibold text-[#9F7C50] dark:text-[#DEC298]"
        >
          جدول الري اليوم · {palmCount} نخلة
        </p>

        {/* Just 2 huge clear numbers */}
        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[var(--hairline-subtle)] bg-[var(--surface-subtle)] p-4 sm:p-5">
            <p className="text-sm font-medium text-[var(--ink-secondary)]">
              Run Water Today
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#1D6FA5] dark:text-[#2E93D6] tabular-nums sm:text-4xl">
              <AnimatedNumber value={calc.runtimeMinutes} />{" "}
              <span className="text-lg font-semibold sm:text-xl">min</span>
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--hairline-subtle)] bg-[var(--surface-subtle)] p-4 sm:p-5">
            <p className="text-sm font-medium text-[var(--ink-secondary)]">
              Water per Palm
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums sm:text-4xl">
              {calc.grossLitresPerTree}{" "}
              <span className="text-lg font-semibold sm:text-xl">L</span>
            </p>
            <p className="mt-1 text-xs font-medium text-[#9F7C50] dark:text-[#DEC298]">
              Next flush: {calc.salinityConfig.nextFlushDate}
            </p>
          </div>
        </div>

        {/* ONE big full-width Primary Action Button */}
        <a
          href={dailyWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="dwl-btn dwl-btn-primary dwl-btn-lg mt-6 !min-h-[56px] w-full"
        >
          <ExternalLink className="h-5 w-5 shrink-0 text-[#DEC298]" />
          <span>Send Today&apos;s Schedule on WhatsApp</span>
          <ArrowRight className="h-5 w-5 shrink-0" strokeWidth={2} />
        </a>
      </section>

      {/* Simple 2-column Big-Tile Menu mirroring Min Al Dhafra */}
      <nav aria-label="Farm tools menu" className="grid grid-cols-2 gap-4">
        {MENU_TILES.map((tile, idx) => {
          const Icon = tile.icon;
          const isWide = idx === MENU_TILES.length - 1;
          const isSosActive = tile.href === "/sos" && valveStatus === "sos";

          return (
            <Link
              key={tile.href}
              href={tile.href}
              className={`emblem-card group relative flex rounded-2xl p-5 transition-all hover:border-[var(--gold)] active:scale-[0.99] ${
                isWide
                  ? "col-span-2 flex-row items-center gap-4"
                  : "flex-col justify-between gap-4"
              } ${
                isSosActive
                  ? "!border-[#C2410C]/60 dark:!border-[#F97316]/60"
                  : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tile.accentClass}`}
                >
                  <Icon className="h-6 w-6" strokeWidth={1.85} />
                </span>

                {!isWide && isSosActive && (
                  <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-[#C2410C] dark:bg-[#F97316] px-2 font-mono-tabular text-xs font-semibold text-white">
                    SOS
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-[var(--ink-primary)]">
                  {tile.title}
                </p>
                <p className="mt-0.5 text-sm leading-snug text-[var(--ink-secondary)]">
                  {tile.subtitle}
                </p>
              </div>

              {isWide && (
                <ArrowRight
                  className="h-5 w-5 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5"
                  strokeWidth={1.85}
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
