"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CheckCircle2 } from "lucide-react";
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

  const unitSuffix = unit === "total_kl" ? "kL" : "L/tree";

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-slate-900">
              30-Day Water Ledger
            </h2>
            {ocrJustVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Friday Borehole OCR Synced
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Historical 300 L/tree baseline vs. FAO-56 recommended &amp;
            OCR-verified litres pumped ({palmCount.toLocaleString()} palms)
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start">
          <button
            type="button"
            onClick={() => setUnit("total_kl")}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              unit === "total_kl"
                ? "bg-[#0f4c5c] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Farm Total (kL)
          </button>
          <button
            type="button"
            onClick={() => setUnit("per_tree")}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              unit === "per_tree"
                ? "bg-[#0f4c5c] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Per Palm (L/tree)
          </button>
        </div>
      </div>

      <div className="w-full min-w-0 h-[300px]">
        {mounted ? (
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
                vertical={false}
              />
              <XAxis
                dataKey="dateLabel"
                tick={{ fontSize: 11, fill: "#64748b" }}
                interval={4}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                unit={unit === "total_kl" ? "k" : ""}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#cbd5e1",
                  borderRadius: "10px",
                  fontSize: "12px",
                  boxShadow: "0 4px 12px rgba(15,76,92,0.08)",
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
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                iconType="circle"
              />
              <Bar
                dataKey="recommended"
                name="FAO-56 Recommended"
                fill="#0f4c5c"
                radius={[3, 3, 0, 0]}
                barSize={9}
              />
              <Bar
                dataKey="actual"
                name="OCR-Verified Pumped"
                fill="#10b981"
                radius={[3, 3, 0, 0]}
                barSize={9}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name="Historical Baseline (300 L/tree)"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
            Loading 30-Day Ledger Chart…
          </div>
        )}
      </div>
    </section>
  );
}
