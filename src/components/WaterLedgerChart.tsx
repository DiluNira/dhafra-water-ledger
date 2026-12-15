"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LedgerDayPoint } from "@/lib/farms";
import { useAppState } from "@/context/AppStateContext";
import { EmblemChip } from "./EmblemUI";

interface WaterLedgerChartProps {
  data14d: LedgerDayPoint[];
  data30d: LedgerDayPoint[];
  ocrJustVerified: boolean;
  palmCount: number;
}

type ChartWindow = "14d" | "30d";

const emptySubscribe = () => () => {};

export default function WaterLedgerChart({
  data14d,
  data30d,
  ocrJustVerified,
  palmCount,
}: WaterLedgerChartProps) {
  const { theme } = useAppState();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [windowRange, setWindowRange] = useState<ChartWindow>("14d");

  const activeData = windowRange === "14d" ? data14d : data30d;
  const isDark = theme === "dark";

  const chartData = activeData.map((point) => ({
    dateLabel: point.dateLabel,
    baseline: Math.round(point.baselineLitres / 1000),
    actual: Math.round(point.verifiedActualLitres / 1000),
  }));

  const todayPoint = activeData[activeData.length - 1];
  const todayActualKl = todayPoint
    ? (todayPoint.verifiedActualLitres / 1000).toFixed(1)
    : "0.0";
  const todayBaseKl = todayPoint
    ? (todayPoint.baselineLitres / 1000).toFixed(1)
    : "0.0";

  const gridStroke = isDark
    ? "rgba(222, 194, 152, 0.12)"
    : "rgba(20, 54, 43, 0.09)";
  const tickColor = isDark ? "#82978D" : "#697D75";
  const actualBarColor = isDark ? "#2E93D6" : "#1D6FA5";
  const baselineLineColor = isDark ? "#DEC298" : "#14362B";

  return (
    <section
      className="emblem-card p-5 sm:p-6 space-y-5 emblem-stage-enter"
      style={{ ["--stagger-idx" as string]: 1 }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
              Water Used vs Old Baseline
            </h2>
            {ocrJustVerified && (
              <EmblemChip variant="emerald">OCR simulated</EmblemChip>
            )}
          </div>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)] tabular-nums">
            Today:{" "}
            <strong className="text-[var(--ink-primary)]">
              {todayActualKl} kL
            </strong>{" "}
            vs {todayBaseKl} kL baseline ({palmCount.toLocaleString()} palms)
          </p>
        </div>

        {/* Simple 14d / 30d toggle */}
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1 self-start sm:self-auto">
          {(["14d", "30d"] as ChartWindow[]).map((w) => (
            <button
              key={w}
              type="button"
              data-active={windowRange === w ? "true" : undefined}
              onClick={() => setWindowRange(w)}
              className="dwl-btn dwl-btn-ghost !min-h-[40px] !px-4 !text-sm"
            >
              {w === "14d" ? "14 Days" : "30 Days"}
            </button>
          ))}
        </div>
      </div>

      {/* Clean 2-Item Legend */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--ink-secondary)]">
        <span className="inline-flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-xs shrink-0"
            style={{ backgroundColor: actualBarColor }}
          />
          Simulated pumped
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="w-5 border-t-2 border-dashed shrink-0"
            style={{ borderColor: baselineLineColor }}
          />
          300 L/palm baseline
        </span>
      </div>

      <div className="w-full min-w-0 h-[260px] sm:h-[300px]">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="2 3"
                stroke={gridStroke}
                vertical={false}
              />
              <XAxis
                dataKey="dateLabel"
                tick={{
                  fontSize: 12,
                  fill: tickColor,
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
                }}
                interval={windowRange === "14d" ? 2 : 5}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
              />
              <YAxis
                tick={{
                  fontSize: 12,
                  fill: tickColor,
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
                }}
                axisLine={false}
                tickLine={false}
                unit="k"
              />
              <Tooltip
                cursor={{
                  fill: isDark
                    ? "rgba(46, 147, 214, 0.08)"
                    : "rgba(29, 111, 165, 0.06)",
                }}
                contentStyle={{
                  backgroundColor: isDark ? "#12211C" : "#FFFFFF",
                  borderColor: isDark
                    ? "rgba(222, 194, 152, 0.35)"
                    : "rgba(196, 164, 124, 0.45)",
                  borderRadius: "12px",
                  fontSize: "14px",
                  color: isDark ? "#F3F6F4" : "#14221D",
                  boxShadow: "0 6px 18px rgba(0,0,0,0.14)",
                }}
                formatter={(
                  value:
                    | number
                    | string
                    | ReadonlyArray<string | number>
                    | undefined,
                  name: string | number | undefined
                ) => {
                  const displayVal = Array.isArray(value)
                    ? value.join(", ")
                    : (value ?? 0);
                  return [`${displayVal} kL`, String(name ?? "")];
                }}
              />
              <Bar
                dataKey="actual"
                name="Simulated pumped"
                fill={actualBarColor}
                radius={[4, 4, 0, 0]}
                barSize={windowRange === "14d" ? 16 : 8}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name="300 L/palm baseline"
                stroke={baselineLineColor}
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline-subtle)] flex items-center justify-center text-sm text-[var(--ink-muted)]">
            Loading chart...
          </div>
        )}
      </div>
    </section>
  );
}
