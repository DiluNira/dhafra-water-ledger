"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, Building2, Zap } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { EmblemChip } from "./EmblemUI";
import WaterLedgerChart from "./WaterLedgerChart";
import { useAppState } from "@/context/AppStateContext";
import { BASELINE_LITRES_PER_TREE } from "@/lib/irrigation";

export default function LedgerPage() {
  const {
    activeFarm,
    palmCount,
    pumpKw,
    energySource,
    pumpSavings,
    calc,
    ledger14d,
    ledger30d,
    ocrBonusLitres,
    totalVerifiedSaved30d,
    displaySavedPct,
    updateParams,
  } = useAppState();

  return (
    <div className="space-y-6">
      {/* Clean Page Header + Back Breadcrumb */}
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D6FA5] dark:text-[#2E93D6] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Today</span>
        </Link>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            Water Savings &amp; MRV Ledger
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            توفير المياه
          </span>
        </div>
        <p className="text-base text-[var(--ink-secondary)]">
          {activeFarm.shortName} · {palmCount.toLocaleString()} palms · Daily water plan with extra water to flush salt
        </p>
      </div>

      {calc.peakSummerDeficitWarning && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#C2410C]/40 bg-[#C2410C]/10 p-4 text-sm text-[#9A3412] dark:border-[#F97316]/40 dark:bg-[#F97316]/15 dark:text-[#FDBA74]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">
              Peak Summer Deficit Warning — {calc.grossLitresPerTree} L/palm
              exceeds {BASELINE_LITRES_PER_TREE} L baseline
            </p>
            <p className="mt-0.5 opacity-90">
              No artificial 295 L cap is applied. Today&apos;s savings are
              reported honestly as 0 L while full leaching-adjusted crop water
              demand is surfaced.
            </p>
          </div>
        </div>
      )}

      {/* Primary KPI Cards */}
      <section
        aria-label="Water savings summary"
        className="grid grid-cols-1 sm:grid-cols-2 gap-5"
      >
        <div className="emblem-card p-6 space-y-2 emblem-stage-enter">
          <p className="text-sm font-semibold text-[var(--ink-muted)]">
            30-Day Simulated Savings
          </p>
          <p className="text-3xl sm:text-4xl font-bold tracking-tight text-[#157347] dark:text-[#34D399] tabular-nums">
            <AnimatedNumber value={totalVerifiedSaved30d} />{" "}
            <span className="text-lg font-medium text-[var(--ink-secondary)]">
              L
            </span>
          </p>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            -{displaySavedPct}% vs {BASELINE_LITRES_PER_TREE} L/palm baseline
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Typical-day estimate. Varies with salinity setting and season.
          </p>
        </div>

        <div
          className="emblem-card p-6 space-y-2 emblem-stage-enter"
          style={{ ["--stagger-idx" as string]: 1 }}
        >
          <p className="text-sm font-semibold text-[var(--ink-muted)]">
            Today&apos;s Simulated Savings
          </p>
          <p className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1D6FA5] dark:text-[#2E93D6] tabular-nums">
            +<AnimatedNumber value={calc.dailySavedLitres} />{" "}
            <span className="text-lg font-medium text-[var(--ink-secondary)]">
              L
            </span>
          </p>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            {calc.peakSummerDeficitWarning
              ? "Peak summer demand exceeds 300 L/palm baseline"
              : `${calc.savingsPct}% less water · ${calc.dailySavedRuntimeMinutes} min less pump runtime`}
          </p>
        </div>
      </section>

      {/* Dual Economic Value Breakdown */}
      <section
        aria-label="Economic buyer model"
        className="grid grid-cols-1 sm:grid-cols-2 gap-5"
      >
        <div className="emblem-card p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
              <Zap className="h-4 w-4 text-[#157347] dark:text-[#34D399]" />
              <span>Borehole Pump Energy Savings</span>
            </span>
            <div
              role="radiogroup"
              aria-label="Pump energy source"
              className="inline-flex items-center rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                role="radio"
                aria-checked={energySource === "electric"}
                onClick={() => updateParams({ energySource: "electric" })}
                className={`rounded-md px-2 py-0.5 transition-colors ${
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
                className={`rounded-md px-2 py-0.5 transition-colors ${
                  energySource === "diesel"
                    ? "bg-[#157347] text-white dark:bg-[#34D399] dark:text-[#0A1310]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                Diesel
              </button>
            </div>
          </div>
          <p className="text-2xl font-bold text-[#157347] dark:text-[#34D399] tabular-nums">
            AED {pumpSavings.annualSavingsAed.toLocaleString()}/yr{" "}
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              ({energySource === "diesel" ? "Diesel pump" : "Electric"})
            </span>
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            ~AED {pumpSavings.monthlySavingsAed.toLocaleString()}/mo · {pumpKw}{" "}
            kW borehole pump saving {pumpSavings.monthlySavedHours} hrs/mo +
            reduced pump wear &amp; maintenance.
          </p>
        </div>

        <div className="emblem-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
              <Building2 className="h-4 w-4 text-[#1D6FA5] dark:text-[#2E93D6]" />
              <span>EAD &amp; ADAFSA MRV Export</span>
            </span>
            <EmblemChip variant="water">Low-Cost Estimate</EmblemChip>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Structured 30-day FAO-56 schedules + Friday WhatsApp meter-photo
            audits could provide zero-hardware groundwater conservation verification — proposed: could support EAD conservation incentives and ADAFSA reporting.
          </p>
        </div>
      </section>

      {/* Al Dhafra Competitive & Regional Impact Comparison */}
      <section className="emblem-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--ink-primary)]">
            Why Existing Options Fail Al Dhafra Smallholders
          </h2>
          <EmblemChip variant="gold">Targets EAD 2025–2050 plan</EmblemChip>
        </div>

        <div className="divide-y divide-[var(--hairline-subtle)] rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)]">
          <div className="grid grid-cols-1 gap-1 p-4 sm:grid-cols-12 sm:items-center sm:gap-4">
            <p className="text-sm font-semibold text-[var(--ink-primary)] sm:col-span-4">
              Commercial IoT (Netafim / Toro / Probes)
            </p>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)] sm:col-span-8 sm:text-sm">
              High upfront hardware cost, sensors that need upkeep in highly saline soil (EAD&apos;s farm survey found average soil salinity of 8–16 dS/m), and dashboards that are often English-only.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-1 p-4 sm:grid-cols-12 sm:items-center sm:gap-4">
            <p className="text-sm font-semibold text-[var(--ink-primary)] sm:col-span-4">
              Fixed Timers / Flood Schedules
            </p>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)] sm:col-span-8 sm:text-sm">
              ~300 L/palm/day year-round, accelerating Liwa aquifer depletion and root-zone salinization.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-1 bg-[var(--primary-soft)] p-4 sm:grid-cols-12 sm:items-center sm:gap-4">
            <p className="text-sm font-semibold text-[#14362B] dark:text-[#DEC298] sm:col-span-4">
              Dhafra Water Ledger
            </p>
            <p className="text-xs leading-relaxed text-[var(--ink-primary)] sm:col-span-8 sm:text-sm">
              Zero hardware, 4-language WhatsApp, extra water to flush salt (skip for tap water), immediate pump energy savings (AED/yr), and proposed ground-level MRV that could support EAD&apos;s 2025–2050 Adaptation Plan.
            </p>
          </div>
        </div>
      </section>

      {/* Clean Water Savings Chart */}
      <WaterLedgerChart
        data14d={ledger14d}
        data30d={ledger30d}
        ocrJustVerified={ocrBonusLitres > 0}
        palmCount={palmCount}
      />
    </div>
  );
}
