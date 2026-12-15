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

interface WaterLedgerChartProps {
  data: LedgerDayPoint[];
  ocrJustVerified: boolean;
  palmCount: number;
}

type ChartUnit = "total_kl" | "per_tree";

const emptySubscribe = () => () => {};

export default function WaterLedgerChart({
  data,
  ocrJustVerified,
  palmCount,
}: WaterLedgerChartProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [unit, setUnit] = useState<ChartUnit>("total_kl");

  const chartData = data.map((point) => ({
    dateLabel: point.dateLabel,
    baseline:
      unit === "total_kl"
        ? Math.round(point.baselineLitres / 1000)
        : point.baselinePerTree,
    recommended:
      unit === "total_kl"
        ? Math.round(point.recommendedLitres / 1000)
        : point.recommendedPerTree,
    actual:
      unit === "total_kl"
        ? Math.round(point.verifiedActualLitres / 1000)
        : point.actualPerTree,
    isOcrVerified: point.isOcrVerified,
  }));

  const todayPoint = data[data.length - 1];
  const todayActualKl = todayPoint
    ? (todayPoint.verifiedActualLitres / 1000).toFixed(1)
    : "0.0";
  const todayBaseKl = todayPoint
    ? (todayPoint.baselineLitres / 1000).toFixed(1)
    : "0.0";

  const unitSuffix = unit === "total_kl" ? "kL" : "L/palm";

  return (
    <section
      className="bg-white border border-[rgba(23,23,21,0.09)] rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] cinema-stage-enter"
      style={{ ["--stagger-idx" as string]: 1 }}
    >
      {/* Headline before trend */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[16px] font-medium text-[#171715]">
              30-day water ledger
            </h2>
            {ocrJustVerified && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#e8f1f3] px-2 py-0.5 text-xs font-medium text-[#0f4c5c]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#157347]" />
                Friday borehole OCR synced
              </span>
            )}
          </div>
          <p className="text-[13px] text-[#52504a] tabular-nums">
            Today: {todayActualKl} kL pumped vs {todayBaseKl} kL historical baseline across{" "}
            {palmCount.toLocaleString()} palms
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[rgba(23,23,21,0.1)] bg-[#faf9f6] p-1 self-start shrink-0">
          <button
            type="button"
            onClick={() => setUnit("total_kl")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
              unit === "total_kl"
                ? "bg-[#0f4c5c] text-white"
                : "text-[#52504a] hover:text-[#171715]"
            }`}
          >
            Farm total (kL)
          </button>
          <button
            type="button"
            onClick={() => setUnit("per_tree")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
              unit === "per_tree"
                ? "bg-[#0f4c5c] text-white"
                : "text-[#52504a] hover:text-[#171715]"
            }`}
          >
            Per palm (L)
          </button>
        </div>
      </div>

      {/* Inline series markers instead of floating legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-[#52504a] mb-3">
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0f4c5c]" />
          Simulated pumped
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#d6d3cd]" />
          FAO-56 target
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 border-t border-dashed border-[#8a867e]" />
          300 L/palm baseline
        </span>
      </div>

      <div className="w-full min-w-0 h-[288px]">
        {mounted ? (
          <ResponsiveContainer width="100%" height={288}>
            <ComposedChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="2 3"
                stroke="rgba(23,23,21,0.07)"
                vertical={false}
              />
              <XAxis
                dataKey="dateLabel"
                tick={{
                  fontSize: 11,
                  fill: "#736f67",
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
                }}
                interval={4}
                axisLine={{ stroke: "rgba(23,23,21,0.12)" }}
                tickLine={false}
              />
              <YAxis
                tick={{
                  fontSize: 11,
                  fill: "#736f67",
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
                }}
                axisLine={false}
                tickLine={false}
                unit={unit === "total_kl" ? "k" : ""}
              />
              <Tooltip
                cursor={{ fill: "rgba(15,76,92,0.04)" }}
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "rgba(23,23,21,0.12)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#171715",
                  boxShadow: "0 4px 12px rgba(23,23,21,0.06)",
                }}
                formatter={(
                  value: number | string | ReadonlyArray<string | number> | undefined,
                  name: string | number | undefined
                ) => {
                  const displayVal = Array.isArray(value)
                    ? value.join(", ")
                    : value ?? 0;
                  return [`${displayVal} ${unitSuffix}`, String(name ?? "")];
                }}
              />
              <Bar
                dataKey="recommended"
                name="FAO-56 target"
                fill="#d6d3cd"
                radius={[2, 2, 0, 0]}
                barSize={7}
              />
              <Bar
                dataKey="actual"
                name="Simulated pumped"
                fill="#0f4c5c"
                radius={[2, 2, 0, 0]}
                barSize={7}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name="300 L/palm baseline"
                stroke="#8a867e"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full rounded-xl bg-[#faf9f6] border border-[rgba(23,23,21,0.08)] flex items-center justify-center text-xs text-[#736f67]">
            Loading 30-day ledger
          </div>
        )}
      </div>
    </section>
  );
}
