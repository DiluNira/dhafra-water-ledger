"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import WaterLedgerChart from "./WaterLedgerChart";
import { useAppState } from "@/context/AppStateContext";
import { BASELINE_LITRES_PER_TREE } from "@/lib/irrigation";

export default function LedgerPage() {
  const {
    activeFarm,
    palmCount,
    calc,
    ledger14d,
    ledger30d,
    ocrBonusLitres,
    totalVerifiedSaved30d,
    displaySavedPct,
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
            Water Savings
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            توفير المياه
          </span>
        </div>
        <p className="text-base text-[var(--ink-secondary)]">
          {activeFarm.shortName} · {palmCount.toLocaleString()} palms
        </p>
      </div>

      {/* Only 2 Large, Airy KPI Cards */}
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
            Simulated savings today · {calc.savingsPct}% less water used
          </p>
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
