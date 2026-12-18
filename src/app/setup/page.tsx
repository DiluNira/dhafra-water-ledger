"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Gauge,
  KeyRound,
  RefreshCw,
  Server,
  Trees,
} from "lucide-react";
import { EmblemChip, RubElHizbCorner } from "@/components/EmblemUI";
import { useAppState } from "@/context/AppStateContext";
import { calculateIrrigation } from "@/lib/irrigation";

type HealthStatus = "checking" | "neon_live" | "demo_fallback";

interface InitDbResponse {
  ok?: boolean;
  mode?: "neon_live" | "demo_fallback";
  message?: string;
  error?: string;
  counts?: {
    users: number;
    farms: number;
    meter_readings: number;
    valve_sos_alerts: number;
    whatsapp_messages: number;
  };
}

export default function SetupPage() {
  const { authUser, weather, createFarm } = useAppState();
  const isAdmin = authUser?.role === "admin";

  // Live health status
  const [healthStatus, setHealthStatus] = useState<HealthStatus>("checking");
  const [healthTimestamp, setHealthTimestamp] = useState<string | null>(null);

  // 1-Click DB Init state (never prefilled with any hardcoded secret or PIN)
  const [adminSecret, setAdminSecret] = useState("");
  const [initLoading, setInitLoading] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [initResult, setInitResult] = useState<InitDbResponse | null>(null);

  // Real User Test Data form state (data_source: "real")
  const [farmName, setFarmName] = useState("");
  const [palms, setPalms] = useState("250");
  const [meterM3, setMeterM3] = useState("1420.5");
  const [pilotLoading, setPilotLoading] = useState(false);
  const [pilotError, setPilotError] = useState<string | null>(null);
  const [pilotSuccess, setPilotSuccess] = useState<string | null>(null);

  async function fetchHealthStatus() {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) {
        return {
          status: "demo_fallback" as const,
          timestamp: null as string | null,
        };
      }
      const data = (await res.json()) as {
        ok?: boolean;
        database?: "neon_live" | "demo_fallback";
        timestamp?: string;
      };
      return {
        status:
          data.database === "neon_live"
            ? ("neon_live" as const)
            : ("demo_fallback" as const),
        timestamp: data.timestamp ?? null,
      };
    } catch {
      return {
        status: "demo_fallback" as const,
        timestamp: null as string | null,
      };
    }
  }

  useEffect(() => {
    let active = true;
    fetchHealthStatus().then((res) => {
      if (!active) return;
      setHealthStatus(res.status);
      setHealthTimestamp(res.timestamp);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleRefreshHealth() {
    setHealthStatus("checking");
    const res = await fetchHealthStatus();
    setHealthStatus(res.status);
    setHealthTimestamp(res.timestamp);
  }

  async function handleInitDb(e: React.FormEvent) {
    e.preventDefault();
    setInitLoading(true);
    setInitError(null);
    setInitResult(null);

    try {
      const trimmed = adminSecret.trim();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (trimmed) {
        headers.Authorization = `Bearer ${trimmed}`;
      }

      const res = await fetch("/api/admin/init-db", {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify(trimmed ? { secret: trimmed } : {}),
      });

      const data = (await res.json()) as InitDbResponse;
      if (!res.ok || !data.ok) {
        setInitError(
          data.error ||
            "Initialization failed. Sign in as Admin or provide AUTH_SECRET."
        );
        return;
      }

      setInitResult(data);
      if (data.mode === "neon_live" || data.mode === "demo_fallback") {
        setHealthStatus(data.mode);
      }
    } catch {
      setInitError("Could not reach /api/admin/init-db. Please try again.");
    } finally {
      setInitLoading(false);
    }
  }

  async function handleLogRealPilotData(e: React.FormEvent) {
    e.preventDefault();
    setPilotError(null);
    setPilotSuccess(null);

    const trimmedName = farmName.trim();
    const palmNum = Number.parseInt(palms, 10);
    const registerNum = Number.parseFloat(meterM3);

    if (trimmedName.length < 2) {
      setPilotError("Enter a farm name (at least 2 characters).");
      return;
    }
    if (!Number.isFinite(palmNum) || palmNum < 1 || palmNum > 50000) {
      setPilotError("Enter a valid palm count (1 to 50,000).");
      return;
    }
    if (!Number.isFinite(registerNum) || registerNum < 0) {
      setPilotError("Enter a valid non-negative meter reading in m³.");
      return;
    }

    setPilotLoading(true);
    try {
      const created = await createFarm({
        shortName: trimmedName,
        region: "Liwa, Al Dhafra",
        palmCount: palmNum,
        mode: "drip",
        salinity: "medium",
        language: "ar",
      });

      if (!created.ok || !created.farm) {
        setPilotError(created.error || "Could not create real test farm.");
        return;
      }

      const calc = calculateIrrigation({
        et0: weather.et0,
        palmCount: palmNum,
        mode: "drip",
        salinity: "medium",
      });

      const meterRes = await fetch("/api/meter-readings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          farmId: created.farm.id,
          meterId: created.farm.meterId,
          registerM3: registerNum,
          pumpedLitres: calc.totalDailyLitres,
          savedLitres: calc.dailySavedLitres,
          source: "Milestone 3 Field Form",
          data_source: "real",
        }),
      });

      const meterData = (await meterRes.json()) as {
        ok?: boolean;
        database?: "neon_live" | "demo_fallback";
        error?: string;
      };

      if (!meterRes.ok || !meterData.ok) {
        setPilotError(
          meterData.error ||
            "Farm created, but meter reading failed to save."
        );
        return;
      }

      const dbLabel =
        meterData.database === "neon_live" ? "Neon Live" : "Demo Mode";
      setPilotSuccess(
        `Saved "${trimmedName}" (${palmNum} palms, ${registerNum.toFixed(1)} m³) with data_source: real (${dbLabel}).`
      );
      setFarmName("");
    } catch {
      setPilotError("Network error while recording pilot data.");
    } finally {
      setPilotLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="space-y-2">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D6FA5] dark:text-[#2E93D6] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Account</span>
        </Link>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            Team Database Setup
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            إعداد قاعدة البيانات
          </span>
        </div>
        <p className="text-base text-[var(--ink-secondary)]">
          Initialize Neon Postgres tables &amp; seed data from any browser
          without CLI, or log real Milestone 3 pilot data.
        </p>
      </div>

      {/* Card 1: Live Status + 1-Click Neon Database Initialization */}
      <section className="emblem-card relative rounded-3xl p-6 sm:p-7 space-y-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-4 opacity-55"
        >
          <RubElHizbCorner className="h-5 w-5 text-[#C4A47C] dark:text-[#DEC298]" />
        </span>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1D6FA5]/12 text-[#1D6FA5] dark:bg-[#2E93D6]/18 dark:text-[#2E93D6]">
              <Server className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold text-[var(--ink-primary)]">
                Database Status
              </p>
              <p className="text-xs text-[var(--ink-muted)] font-mono-tabular">
                {healthTimestamp
                  ? `Checked ${new Date(healthTimestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : "Live /api/health check"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <EmblemChip
              variant={healthStatus === "neon_live" ? "emerald" : "gold"}
            >
              <Database className="mr-1 inline h-3 w-3" />
              {healthStatus === "checking"
                ? "Checking..."
                : healthStatus === "neon_live"
                  ? "Neon Live"
                  : "Demo Mode"}
            </EmblemChip>
            <button
              type="button"
              onClick={handleRefreshHealth}
              aria-label="Refresh database status"
              className="dwl-btn dwl-btn-ghost dwl-btn-icon !h-9 !w-9 !min-h-[36px]"
            >
              <RefreshCw
                className={`h-4 w-4 ${healthStatus === "checking" ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        <form onSubmit={handleInitDb} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="setup-admin-secret"
              className="block text-sm font-semibold text-[var(--ink-primary)]"
            >
              {isAdmin
                ? "AUTH_SECRET (optional — signed in as Admin)"
                : "Admin AUTH_SECRET"}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                id="setup-admin-secret"
                type="password"
                required={!isAdmin}
                value={adminSecret}
                onChange={(e) => setAdminSecret(e.target.value)}
                placeholder="Enter AUTH_SECRET"
                className="min-h-[54px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] pl-11 pr-4 font-mono-tabular text-base text-[var(--ink-primary)] focus:border-[#C4A47C] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={initLoading}
            className="dwl-btn dwl-btn-primary dwl-btn-lg !min-h-[56px] w-full"
          >
            <Database className="h-5 w-5 shrink-0 text-[#DEC298]" />
            <span>
              {initLoading
                ? "Initializing Neon Database..."
                : "1-Click Initialize Neon Database & Seed Data"}
            </span>
          </button>
        </form>

        {initError && (
          <div
            role="alert"
            className="rounded-xl border border-[#C2410C]/45 bg-[#FFF7ED] px-4 py-3 text-sm font-medium text-[#9A3412] dark:bg-[#2A150B] dark:text-[#FDBA74]"
          >
            {initError}
          </div>
        )}

        {initResult && initResult.ok && (
          <div
            role="status"
            className="space-y-3 rounded-2xl border border-[#157347]/40 bg-[#ECFDF5] p-4 text-sm text-[#14532D] dark:bg-[#0F2A1F] dark:text-[#A7F3D0]"
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {initResult.mode === "neon_live"
                  ? "Neon Postgres initialized & seeded successfully!"
                  : "Demo Fallback Mode Active"}
              </span>
            </div>

            {initResult.message && (
              <p className="text-xs leading-relaxed opacity-90">
                {initResult.message}
              </p>
            )}

            {initResult.counts && (
              <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-5">
                {Object.entries(initResult.counts).map(([table, count]) => (
                  <div
                    key={table}
                    className="rounded-xl border border-[#157347]/25 bg-white/70 px-3 py-2 text-center dark:bg-[#12211C]/70"
                  >
                    <p className="font-mono-tabular text-lg font-bold">
                      {count}
                    </p>
                    <p className="truncate text-[11px] opacity-80">
                      {table.replace("_", " ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Card 2: Log Real User Test Data (data_source: real) */}
      <section className="emblem-card relative rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
              Log Real User Test Data
            </h2>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Record Milestone 3 pilot entries directly into Neon from your
              phone.
            </p>
          </div>
          <EmblemChip variant="water">data_source: real</EmblemChip>
        </div>

        <form onSubmit={handleLogRealPilotData} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="pilot-farm-name"
              className="block text-sm font-semibold text-[var(--ink-primary)]"
            >
              Farm Name
            </label>
            <div className="relative">
              <Trees className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                id="pilot-farm-name"
                type="text"
                required
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                placeholder="e.g. Liwa Pilot Farm 1"
                className="min-h-[54px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] pl-11 pr-4 text-base text-[var(--ink-primary)] focus:border-[#C4A47C] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="pilot-palms"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Palms
              </label>
              <input
                id="pilot-palms"
                type="number"
                min={1}
                max={50000}
                required
                value={palms}
                onChange={(e) => setPalms(e.target.value)}
                className="min-h-[54px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 font-mono-tabular text-base text-[var(--ink-primary)] focus:border-[#C4A47C] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pilot-meter-m3"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Meter Reading (m³)
              </label>
              <div className="relative">
                <Gauge className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  id="pilot-meter-m3"
                  type="number"
                  step="0.1"
                  min={0}
                  required
                  value={meterM3}
                  onChange={(e) => setMeterM3(e.target.value)}
                  className="min-h-[54px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] pl-11 pr-4 font-mono-tabular text-base text-[var(--ink-primary)] focus:border-[#C4A47C] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {pilotError && (
            <div
              role="alert"
              className="rounded-xl border border-[#C2410C]/45 bg-[#FFF7ED] px-4 py-3 text-sm font-medium text-[#9A3412] dark:bg-[#2A150B] dark:text-[#FDBA74]"
            >
              {pilotError}
            </div>
          )}

          {pilotSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#157347]/40 bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#14532D] dark:bg-[#0F2A1F] dark:text-[#A7F3D0]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{pilotSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={pilotLoading}
            className="dwl-btn dwl-btn-water dwl-btn-lg !min-h-[54px] w-full"
          >
            <span>
              {pilotLoading
                ? "Saving Real Pilot Data..."
                : "Save Real Pilot Farm & Meter Reading"}
            </span>
          </button>
        </form>
      </section>
    </div>
  );
}
