"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Droplets,
  Languages,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Waves,
  Wrench,
} from "lucide-react";
import WaterLedgerChart from "./WaterLedgerChart";
import WhatsAppPanel from "./WhatsAppPanel";
import {
  ChatMessage,
  FarmProfile,
  PRELOADED_FARMS,
  SparePartMatch,
  generate30DayLedger,
  getInitialChatMessages,
} from "@/lib/farms";
import {
  BASELINE_LITRES_PER_TREE,
  IRRIGATION_MODES,
  IrrigationMode,
  SALINITY_TIERS,
  SalinityTier,
  WORKER_LANGUAGES,
  WorkerLanguage,
  calculateIrrigation,
} from "@/lib/irrigation";
import { formatDailyPushMessage } from "@/lib/messages";
import { WeatherData } from "@/lib/weather";

interface DashboardClientProps {
  initialWeather: WeatherData;
}

interface PersistedState {
  selectedFarmId: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  ocrBonusLitres: number;
  ocrTodayPumpedLitres?: number;
  valveStatus: "all_clear" | "sos";
  spareMatch: SparePartMatch | null;
  chatByFarm: Record<string, ChatMessage[]>;
}

const STORAGE_KEY = "dhafra_water_ledger_v1";

function buildDefaultState(): PersistedState {
  const defaultFarm = PRELOADED_FARMS[0];
  return {
    selectedFarmId: defaultFarm.id,
    palmCount: defaultFarm.palmCount,
    mode: defaultFarm.mode,
    salinity: defaultFarm.salinity,
    language: defaultFarm.language,
    ocrBonusLitres: 0,
    ocrTodayPumpedLitres: undefined,
    valveStatus: "all_clear",
    spareMatch: null,
    chatByFarm: {
      [defaultFarm.id]: getInitialChatMessages(defaultFarm),
    },
  };
}

export default function DashboardClient({
  initialWeather,
}: DashboardClientProps) {
  const [weather, setWeather] = useState<WeatherData>(initialWeather);
  const [state, setState] = useState<PersistedState>(buildDefaultState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/weather", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<WeatherData>) : null))
      .then((live) => {
        if (active && live && typeof live.et0 === "number") {
          setWeather(live);
        }
      })
      .catch(() => {
        // Keep initialWeather on error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<PersistedState>;
          if (parsed && parsed.selectedFarmId) {
            setState((prev) => ({
              ...prev,
              ...parsed,
              chatByFarm: parsed.chatByFarm ?? prev.chatByFarm,
            }));
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state, hydrated]);

  const activeFarm: FarmProfile = useMemo(() => {
    return (
      PRELOADED_FARMS.find((f) => f.id === state.selectedFarmId) ??
      PRELOADED_FARMS[0]
    );
  }, [state.selectedFarmId]);

  const calc = useMemo(
    () =>
      calculateIrrigation({
        et0: weather.et0,
        palmCount: state.palmCount,
        mode: state.mode,
        salinity: state.salinity,
      }),
    [weather.et0, state.palmCount, state.mode, state.salinity]
  );

  const previewMessage = useMemo(
    () =>
      formatDailyPushMessage({
        farmName: activeFarm.name,
        palmCount: state.palmCount,
        mode: state.mode,
        salinity: state.salinity,
        language: state.language,
        calc,
        et0: weather.et0,
        tempMax: weather.tempMax,
      }),
    [
      activeFarm.name,
      state.palmCount,
      state.mode,
      state.salinity,
      state.language,
      calc,
      weather.et0,
      weather.tempMax,
    ]
  );

  const ledgerData = useMemo(
    () =>
      generate30DayLedger(
        {
          palmCount: state.palmCount,
          mode: state.mode,
          salinity: state.salinity,
        },
        weather.et0,
        state.ocrTodayPumpedLitres
      ),
    [
      state.palmCount,
      state.mode,
      state.salinity,
      weather.et0,
      state.ocrTodayPumpedLitres,
    ]
  );

  const currentChatMessages = useMemo(() => {
    return (
      state.chatByFarm[activeFarm.id] ?? getInitialChatMessages(activeFarm)
    );
  }, [state.chatByFarm, activeFarm]);

  const totalVerifiedSaved30d =
    activeFarm.baseVerifiedSaved30d + state.ocrBonusLitres;
  const displaySavedPct =
    state.ocrBonusLitres > 0
      ? Math.min(82, activeFarm.baseSavedPct + 1)
      : activeFarm.baseSavedPct;

  function handleSelectFarm(farmId: string) {
    const farm =
      PRELOADED_FARMS.find((f) => f.id === farmId) ?? PRELOADED_FARMS[0];
    setState((prev) => ({
      ...prev,
      selectedFarmId: farm.id,
      palmCount: farm.palmCount,
      mode: farm.mode,
      salinity: farm.salinity,
      language: farm.language,
      ocrBonusLitres: 0,
      ocrTodayPumpedLitres: undefined,
      valveStatus: "all_clear",
      spareMatch: null,
      chatByFarm: {
        ...prev.chatByFarm,
        [farm.id]: prev.chatByFarm[farm.id] ?? getInitialChatMessages(farm),
      },
    }));
  }

  function handleAppendMessages(newMsgs: ChatMessage[]) {
    setState((prev) => {
      const existing =
        prev.chatByFarm[activeFarm.id] ?? getInitialChatMessages(activeFarm);
      return {
        ...prev,
        chatByFarm: {
          ...prev.chatByFarm,
          [activeFarm.id]: [...existing, ...newMsgs],
        },
      };
    });
  }

  function handleMeterOcrVerified(
    pumpedLitresToday: number,
    savedLitresToday: number
  ) {
    setState((prev) => ({
      ...prev,
      ocrBonusLitres: savedLitresToday,
      ocrTodayPumpedLitres: pumpedLitresToday,
    }));
  }

  function handleTriggerSos(match: SparePartMatch) {
    setState((prev) => ({
      ...prev,
      valveStatus: "sos",
      spareMatch: match,
    }));
  }

  function handleResolveSos() {
    setState((prev) => ({
      ...prev,
      valveStatus: "all_clear",
      spareMatch: null,
    }));
  }

  function handleResetDemo() {
    const fresh = buildDefaultState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f9f9]">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0f4c5c] text-white flex items-center justify-center shadow-xs shrink-0">
              <Droplets className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold text-[#0f4c5c] tracking-tight">
                  Dhafra Water Ledger{" "}
                  <span className="font-semibold text-slate-700" dir="rtl">
                    (سجل مياه الظفرة)
                  </span>
                </h1>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-500 mt-0.5">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  Liwa ET0:{" "}
                  <strong className="tabular-nums text-[#0f4c5c]">
                    {weather.et0} mm/day
                  </strong>{" "}
                  · Max {weather.tempMax}°C
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    weather.source === "live"
                      ? "bg-teal-50 text-[#0f4c5c] border border-teal-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {weather.source === "live"
                    ? "Live Open-Meteo FAO-56"
                    : "Offline Fallback ET0"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label className="sr-only" htmlFor="farm-selector">
              Select Al Dhafra Farm
            </label>
            <select
              id="farm-selector"
              value={activeFarm.id}
              onChange={(e) => handleSelectFarm(e.target.value)}
              className="text-xs sm:text-sm font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/30 focus:border-[#0f4c5c] max-w-full"
            >
              {PRELOADED_FARMS.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.name} · {farm.palmCount} Palms ·{" "}
                  {IRRIGATION_MODES[farm.mode].label}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              WhatsApp Business API: Connected
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Live SOS Alert Banner when Triggered */}
        {state.valveStatus === "sos" && state.spareMatch && (
          <div className="rounded-2xl bg-rose-50 border border-rose-300 p-4 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <AlertOctagon className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-rose-900">
                    SOS Alert: Broken 2&quot; PVC Valve Reported (Zone B)
                  </span>
                  <span className="text-[11px] font-semibold bg-rose-200 text-rose-900 px-2 py-0.5 rounded-full">
                    Spare Match &lt; 60 min
                  </span>
                </div>
                <p className="text-xs text-rose-800 mt-1 flex items-center gap-1.5 flex-wrap">
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <strong>{state.spareMatch.supplierName}</strong> (
                  {state.spareMatch.distanceLabel} · ETA{" "}
                  {state.spareMatch.etaMinutes} min) —{" "}
                  {state.spareMatch.partName} (AED {state.spareMatch.priceAed})
                </p>
                <p className="text-xs text-rose-700 mt-0.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  Backup: {state.spareMatch.neighborBackup}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResolveSos}
              className="px-4 py-2 rounded-xl bg-white hover:bg-rose-100 border border-rose-300 text-rose-900 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
            >
              Mark Valve Repaired
            </button>
          </div>
        )}

        {/* 4 KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Today&apos;s Recommended Runtime
              </span>
              <span className="w-8 h-8 rounded-lg bg-teal-50 text-[#0f4c5c] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-bold text-[#0f4c5c] tabular-nums">
                {calc.runtimeMinutes} mins
              </div>
              <p className="text-xs text-slate-600 mt-1 tabular-nums">
                <strong>{calc.grossLitresPerTree} L per tree</strong> vs.{" "}
                {BASELINE_LITRES_PER_TREE} L baseline ({calc.savingsPct}% less)
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between tabular-nums">
              <span>Farm total: {(calc.totalDailyLitres / 1000).toFixed(1)} kL</span>
              <span>ET0: {weather.et0} mm/d</span>
            </div>
          </div>

          {/* KPI 2 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                30-Day Verified Water Saved
              </span>
              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Droplets className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-bold text-slate-900 tabular-nums">
                {totalVerifiedSaved30d.toLocaleString()} L
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums">
                  {displaySavedPct}% saved
                </span>
                {state.ocrBonusLitres > 0 && (
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    +{state.ocrBonusLitres.toLocaleString()} L OCR synced
                  </span>
                )}
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
              <span>Meter ID: {activeFarm.meterId}</span>
              <span>Friday Photo OCR</span>
            </div>
          </div>

          {/* KPI 3 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Soil Salinity Risk Tier
              </span>
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  state.salinity === "high"
                    ? "bg-amber-50 text-amber-700"
                    : state.salinity === "medium"
                      ? "bg-yellow-50 text-yellow-700"
                      : "bg-teal-50 text-[#0f4c5c]"
                }`}
              >
                <Waves className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-bold text-slate-900">
                {calc.salinityConfig.shortTier}
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Leaching fraction:{" "}
                <strong className="text-[#0f4c5c]">
                  +{calc.salinityConfig.leachingPct}%
                </strong>{" "}
                ({calc.salinityConfig.flushCadence})
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-600 flex items-center justify-between">
              <span>Next Salt-Leaching Flush:</span>
              <strong className="text-[#0f4c5c]">
                {calc.salinityConfig.nextFlushDate}
              </strong>
            </div>
          </div>

          {/* KPI 4 */}
          <div
            className={`border rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors ${
              state.valveStatus === "sos"
                ? "bg-rose-50 border-rose-300"
                : "bg-white border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active Valve / Pump Status
              </span>
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  state.valveStatus === "sos"
                    ? "bg-rose-600 text-white"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {state.valveStatus === "sos" ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
              </span>
            </div>
            <div className="mt-3">
              <div
                className={`text-2xl font-bold flex items-center gap-2 ${
                  state.valveStatus === "sos"
                    ? "text-rose-700"
                    : "text-emerald-700"
                }`}
              >
                {state.valveStatus === "sos" ? "SOS Alert" : "All Clear"}
              </div>
              <p
                className={`text-xs mt-1 ${
                  state.valveStatus === "sos"
                    ? "text-rose-800 font-medium"
                    : "text-slate-600"
                }`}
              >
                {state.valveStatus === "sos"
                  ? 'Zone B 2" PVC valve crack · Mezaira\'a match < 60m'
                  : "Mainline & sub-zone valves operating normally"}
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-200/70 text-[11px] flex items-center justify-between">
              <span className="text-slate-500">{activeFarm.location}</span>
              {state.valveStatus === "sos" ? (
                <button
                  type="button"
                  onClick={handleResolveSos}
                  className="font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  Resolve
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  No leaks
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Chart + Interactive Calculator */}
          <div className="lg:col-span-7 space-y-6">
            <WaterLedgerChart
              data={ledgerData}
              ocrJustVerified={state.ocrBonusLitres > 0}
              palmCount={state.palmCount}
            />

            {/* Interactive Irrigation & Salinity Calculator */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Sprout className="w-4 h-4 text-[#0f4c5c]" />
                    Interactive Irrigation &amp; Salinity Calculator
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Adjust farm parameters — recalculates FAO-56 runtime &amp;
                    updates the worker WhatsApp preview instantly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0f4c5c] bg-slate-100 hover:bg-slate-200/70 px-3 py-1.5 rounded-lg self-start transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Palm Count */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="palm-count-input"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Date Palm Count
                    </label>
                    <input
                      id="palm-count-input"
                      type="number"
                      min={10}
                      max={5000}
                      value={state.palmCount}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          palmCount: Math.max(
                            1,
                            Math.min(5000, Number(e.target.value) || 1)
                          ),
                        }))
                      }
                      className="w-20 text-right text-sm font-bold text-[#0f4c5c] bg-white border border-slate-300 rounded-lg px-2 py-1 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/30"
                    />
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={1000}
                    step={1}
                    value={Math.min(1000, state.palmCount)}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        palmCount: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#0f4c5c] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                    <span>50 palms</span>
                    <span>Default: 313</span>
                    <span>1,000+ palms</span>
                  </div>
                </div>

                {/* Worker Language */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-[#0f4c5c]" />
                    Worker WhatsApp Language
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(WORKER_LANGUAGES) as WorkerLanguage[]).map(
                      (langKey) => {
                        const lang = WORKER_LANGUAGES[langKey];
                        const active = state.language === langKey;
                        return (
                          <button
                            key={langKey}
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                language: langKey,
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                                : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            {lang.label} ({lang.nativeLabel})
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Irrigation Mode */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <span className="text-xs font-semibold text-slate-700 block">
                    Irrigation Mode &amp; Efficiency
                  </span>
                  <div className="space-y-1.5">
                    {(Object.keys(IRRIGATION_MODES) as IrrigationMode[]).map(
                      (modeKey) => {
                        const m = IRRIGATION_MODES[modeKey];
                        const active = state.mode === modeKey;
                        return (
                          <button
                            key={modeKey}
                            type="button"
                            onClick={() =>
                              setState((prev) => ({ ...prev, mode: modeKey }))
                            }
                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                                : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <span>{m.label}</span>
                            <span className="tabular-nums opacity-90">
                              {m.efficiencyPct}% eff.
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Groundwater Salinity */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <span className="text-xs font-semibold text-slate-700 block">
                    Groundwater Salinity (Leaching Req.)
                  </span>
                  <div className="space-y-1.5">
                    {(Object.keys(SALINITY_TIERS) as SalinityTier[]).map(
                      (salKey) => {
                        const s = SALINITY_TIERS[salKey];
                        const active = state.salinity === salKey;
                        return (
                          <button
                            key={salKey}
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                salinity: salKey,
                              }))
                            }
                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                                : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <span>{s.shortTier}</span>
                            <span className="tabular-nums opacity-90">
                              +{s.leachingPct}% LF
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>

              {/* Live WhatsApp Message Preview */}
              <div className="rounded-2xl border border-emerald-200 bg-[#efeae2]/65 p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                  <span className="text-xs font-semibold text-[#0f4c5c]">
                    Live 6:00 AM WhatsApp Message Preview (
                    {previewMessage.languageLabel})
                  </span>
                  <span className="text-[11px] font-medium text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full tabular-nums">
                    {calc.runtimeMinutes} mins · {calc.grossLitresPerTree}{" "}
                    L/tree · {calc.savingsPct}% saved
                  </span>
                </div>
                <div
                  dir={previewMessage.dir}
                  className="bg-[#dcfce7] border border-emerald-200 rounded-xl px-4 py-3 text-xs text-slate-900 leading-relaxed whitespace-pre-line shadow-xs"
                >
                  {previewMessage.text}
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Live WhatsApp Simulator Panel */}
          <div className="lg:col-span-5">
            <WhatsAppPanel
              farmName={activeFarm.name}
              workerName={activeFarm.workerName}
              workerPhone={activeFarm.workerPhone}
              meterId={activeFarm.meterId}
              palmCount={state.palmCount}
              mode={state.mode}
              salinity={state.salinity}
              language={state.language}
              messages={currentChatMessages}
              onAppendMessages={handleAppendMessages}
              onMeterOcrVerified={handleMeterOcrVerified}
              onTriggerSos={handleTriggerSos}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Team 404: Footprint Not Found · Tatweer Hackathon Edition 2 (Al
            Dhafra, UAE — Track 1: Environment)
          </span>
          <span>
            Zero-Hardware FAO-56 + WhatsApp Business Cloud API · Al Dhafra:
            7,513 farms · 2.35M date palms
          </span>
        </div>
      </footer>
    </div>
  );
}
