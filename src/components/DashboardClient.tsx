"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  Languages,
  MapPin,
  RotateCcw,
  Sprout,
  Wrench,
} from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import BrandMark from "./BrandMark";
import CinematicLoader from "./CinematicLoader";
import WaterLedgerChart from "./WaterLedgerChart";
import WhatsAppPanel, { WhatsAppSimulatorHandle } from "./WhatsAppPanel";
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
  const simulatorRef = useRef<WhatsAppSimulatorHandle | null>(null);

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

  const handleSelectFarm = useCallback((farmId: string) => {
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
  }, []);

  const handleAppendMessages = useCallback(
    (newMsgs: ChatMessage[]) => {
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
    },
    [activeFarm]
  );

  const handleMeterOcrVerified = useCallback(
    (pumpedLitresToday: number, savedLitresToday: number) => {
      setState((prev) => ({
        ...prev,
        ocrBonusLitres: savedLitresToday,
        ocrTodayPumpedLitres: pumpedLitresToday,
      }));
    },
    []
  );

  const handleTriggerSos = useCallback((match: SparePartMatch) => {
    setState((prev) => ({
      ...prev,
      valveStatus: "sos",
      spareMatch: match,
    }));
  }, []);

  const handleResolveSos = useCallback(() => {
    setState((prev) => ({
      ...prev,
      valveStatus: "all_clear",
      spareMatch: null,
    }));
  }, []);

  function handleResetDemo() {
    const fresh = buildDefaultState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  // Crew keyboard shortcuts: 1/2/3 farm switch, P push, M meter OCR, S valve SOS
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "1" && PRELOADED_FARMS[0]) {
        handleSelectFarm(PRELOADED_FARMS[0].id);
      } else if (key === "2" && PRELOADED_FARMS[1]) {
        handleSelectFarm(PRELOADED_FARMS[1].id);
      } else if (key === "3" && PRELOADED_FARMS[2]) {
        handleSelectFarm(PRELOADED_FARMS[2].id);
      } else if (key === "p") {
        simulatorRef.current?.push();
      } else if (key === "m") {
        simulatorRef.current?.ocr();
      } else if (key === "s") {
        simulatorRef.current?.sos();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSelectFarm]);

  const allocatedRatio = Math.min(
    1,
    Math.max(0.08, calc.grossLitresPerTree / BASELINE_LITRES_PER_TREE)
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f5f1] text-[#171715]">
      <CinematicLoader et0={weather.et0} runtimeMinutes={calc.runtimeMinutes} />

      {/* Top Instrument Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-[rgba(23,23,21,0.09)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark size={32} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[16px] font-medium text-[#171715] leading-tight">
                  Dhafra Water Ledger
                </h1>
                <span
                  className="text-sm font-normal text-[#52504a]"
                  dir="rtl"
                >
                  سجل مياه الظفرة
                </span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap text-xs text-[#736f67] font-mono-tabular mt-0.5">
                <span>23.13°N 53.78°E</span>
                <span>·</span>
                <span>
                  ET0 <strong className="font-medium text-[#0f4c5c]">{weather.et0} mm/d</strong>
                </span>
                <span>·</span>
                <span>Max {weather.tempMax}°C</span>
                <span>·</span>
                <span>
                  {weather.source === "live"
                    ? "Open-Meteo live"
                    : "Offline fallback"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label className="sr-only" htmlFor="farm-selector">
              Select Al Dhafra farm
            </label>
            <select
              id="farm-selector"
              value={activeFarm.id}
              onChange={(e) => handleSelectFarm(e.target.value)}
              className="min-h-[38px] text-xs sm:text-[13px] font-medium text-[#171715] bg-[#faf9f6] hover:bg-[#efede7] border border-[rgba(23,23,21,0.14)] rounded-lg px-3 py-1.5 transition-colors duration-150 focus:outline-none focus:border-[#0f4c5c] max-w-full cursor-pointer"
            >
              {PRELOADED_FARMS.map((farm, idx) => (
                <option key={farm.id} value={farm.id}>
                  [{idx + 1}] {farm.name} · {farm.palmCount} palms ·{" "}
                  {IRRIGATION_MODES[farm.mode].label}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#faf9f6] border border-[rgba(23,23,21,0.09)] text-xs font-medium text-[#171715] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#157347]" />
              WhatsApp: demo mode (simulator)
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Live SOS Alert Banner when Triggered */}
        {state.valveStatus === "sos" && state.spareMatch && (
          <div className="rounded-2xl bg-[#fef2f2] border border-[rgba(185,28,28,0.28)] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 cinema-msg-enter">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#b91c1c] text-white flex items-center justify-center shrink-0">
                <AlertOctagon className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-[#7f1d1d]">
                    Zone B 2&quot; PVC valve fracture reported
                  </span>
                  <span className="text-[11px] font-mono-tabular bg-[#fee2e2] text-[#991b1b] px-2 py-0.5 rounded-sm">
                    Spare match &lt; 60 min
                  </span>
                </div>
                <p className="text-xs text-[#991b1b] flex items-center gap-1.5 flex-wrap tabular-nums">
                  <Wrench className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="font-medium">{state.spareMatch.supplierName}</span> (
                  {state.spareMatch.distanceLabel} · ETA{" "}
                  {state.spareMatch.etaMinutes} min) —{" "}
                  {state.spareMatch.partName} (AED {state.spareMatch.priceAed})
                </p>
                <p className="text-xs text-[#7f1d1d] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                  Neighbor backup: {state.spareMatch.neighborBackup}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResolveSos}
              className="min-h-[38px] px-4 py-2 rounded-lg bg-white hover:bg-[#fee2e2] border border-[rgba(185,28,28,0.25)] text-[#991b1b] text-xs font-medium shrink-0 transition-colors duration-150 cursor-pointer"
            >
              Mark valve repaired
            </button>
          </div>
        )}

        {/* Signature Set: Hydrological Allocation Band (asymmetric 5 + 7 hairline ledger) */}
        <section
          aria-label="Daily hydrological allocation summary"
          className="bg-white border border-[rgba(23,23,21,0.09)] rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden cinema-stage-enter"
          style={{ ["--stagger-idx" as string]: 0 }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[rgba(23,23,21,0.09)]">
            {/* Lit Primary Region (5 cols): Today's 06:00 Schedule + Aquifer Allocation Bar */}
            <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#52504a]">
                    Today&apos;s 06:00 valve schedule
                  </p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <AnimatedNumber
                      value={calc.runtimeMinutes}
                      className="text-[36px] leading-none font-medium tracking-[-0.025em] text-[#0f4c5c]"
                    />
                    <span className="text-base font-normal text-[#52504a]">
                      min
                    </span>
                  </div>
                  <p className="text-[13px] text-[#52504a] mt-2 tabular-nums">
                    <AnimatedNumber
                      value={calc.grossLitresPerTree}
                      className="font-medium text-[#171715]"
                    />{" "}
                    L/palm vs {BASELINE_LITRES_PER_TREE} L baseline ({calc.savingsPct}% conserved)
                  </p>
                </div>

                <div className="text-right font-mono-tabular">
                  <p className="text-[11px] text-[#736f67]">Farm dispatch</p>
                  <p className="text-sm font-medium text-[#171715] mt-0.5">
                    {(calc.totalDailyLitres / 1000).toFixed(1)} kL
                  </p>
                </div>
              </div>

              {/* Daily Aquifer Allocation Bar (GPU scaleX transform) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#736f67]">
                  <span>
                    Allocated {calc.grossLitresPerTree} L/palm
                  </span>
                  <span>
                    Conserved {BASELINE_LITRES_PER_TREE - calc.grossLitresPerTree} L/palm
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-sm bg-[#efede7] overflow-hidden">
                  <div
                    className="h-full bg-[#0f4c5c] origin-left transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ transform: `scaleX(${allocatedRatio})` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#736f67]">
                  <span>{calc.modeConfig.label} ({calc.modeConfig.efficiencyPct}% eff.)</span>
                  <span className="font-mono-tabular">
                    Baseline {BASELINE_LITRES_PER_TREE} L/palm
                  </span>
                </div>
              </div>
            </div>

            {/* Secondary Telemetry Cells (7 cols) */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[rgba(23,23,21,0.09)]">
              {/* Cell 1: 30-day verified water saved */}
              <div className="p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#52504a]">
                    30-day simulated savings
                  </p>
                  <div className="text-[26px] leading-tight font-medium text-[#171715] mt-2 tabular-nums">
                    <AnimatedNumber value={totalVerifiedSaved30d} />{" "}
                    <span className="text-sm font-normal text-[#52504a]">L</span>
                  </div>
                  <p className="text-xs text-[#157347] font-medium mt-1.5 tabular-nums">
                    -{displaySavedPct}% vs 300 L baseline
                  </p>
                  {state.ocrBonusLitres > 0 && (
                    <p className="text-[11px] font-mono-tabular text-[#0f4c5c] mt-1">
                      +{state.ocrBonusLitres.toLocaleString()} L OCR synced
                    </p>
                  )}
                </div>
                <div className="pt-3 border-t border-[rgba(23,23,21,0.07)] text-[11px] text-[#736f67] font-mono-tabular">
                  Meter {activeFarm.meterId}
                </div>
              </div>

              {/* Cell 2: Groundwater salinity */}
              <div className="p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#52504a]">
                      Soil salinity tier
                    </p>
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rotate-45 ${
                        state.salinity === "high"
                          ? "bg-[#9a5b13]"
                          : state.salinity === "medium"
                            ? "bg-[#b47b2b]"
                            : "bg-[#0f4c5c]"
                      }`}
                    />
                  </div>
                  <div className="text-[22px] leading-tight font-medium text-[#171715] mt-2 tabular-nums">
                    {calc.salinityConfig.shortTier}
                  </div>
                  <p className="text-xs text-[#52504a] mt-1.5 tabular-nums">
                    +{calc.salinityConfig.leachingPct}% leaching · {calc.salinityConfig.flushCadence}
                  </p>
                </div>
                <div className="pt-3 border-t border-[rgba(23,23,21,0.07)] text-[11px] text-[#52504a] flex items-center justify-between">
                  <span className="text-[#736f67]">Next flush</span>
                  <span className="font-medium text-[#0f4c5c] font-mono-tabular">
                    {calc.salinityConfig.nextFlushDate}
                  </span>
                </div>
              </div>

              {/* Cell 3: Hydraulic line status */}
              <div
                className={`p-6 flex flex-col justify-between gap-4 transition-colors duration-200 ${
                  state.valveStatus === "sos" ? "bg-[#fef2f2]/70" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#52504a]">
                      Valve &amp; pump line
                    </p>
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 ${
                        state.valveStatus === "sos"
                          ? "bg-[#b91c1c] rounded-xs"
                          : "bg-[#157347] rounded-full"
                      }`}
                    />
                  </div>
                  <div
                    className={`text-[22px] leading-tight font-medium mt-2 ${
                      state.valveStatus === "sos"
                        ? "text-[#b91c1c]"
                        : "text-[#157347]"
                    }`}
                  >
                    {state.valveStatus === "sos" ? "SOS alert" : "All clear"}
                  </div>
                  <p
                    className={`text-xs mt-1.5 ${
                      state.valveStatus === "sos"
                        ? "text-[#991b1b]"
                        : "text-[#52504a]"
                    }`}
                  >
                    {state.valveStatus === "sos"
                      ? 'Zone B 2" PVC leak · spare 14 min'
                      : "Mainline & sub-zones nominal"}
                  </p>
                </div>
                <div className="pt-3 border-t border-[rgba(23,23,21,0.07)] text-[11px] flex items-center justify-between gap-2">
                  <span className="text-[#736f67] truncate">
                    {activeFarm.location}
                  </span>
                  {state.valveStatus === "sos" && (
                    <button
                      type="button"
                      onClick={handleResolveSos}
                      className="font-medium text-[#991b1b] hover:underline shrink-0 cursor-pointer"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Chart + Field Parameters & Preview */}
          <div className="lg:col-span-7 space-y-6">
            <WaterLedgerChart
              data={ledgerData}
              ocrJustVerified={state.ocrBonusLitres > 0}
              palmCount={state.palmCount}
            />

            {/* Field Parameters & 06:00 Message Preview */}
            <section
              className="bg-white border border-[rgba(23,23,21,0.09)] rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5 cinema-stage-enter"
              style={{ ["--stagger-idx" as string]: 2 }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-medium text-[#171715] flex items-center gap-2">
                    <Sprout className="w-4 h-4 text-[#736f67]" strokeWidth={1.5} />
                    Field parameters &amp; 06:00 preview
                  </h2>
                  <p className="text-[13px] text-[#52504a] mt-0.5">
                    Adjust farm settings to update the FAO-56 schedule and multilingual WhatsApp dispatch
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52504a] hover:text-[#171715] bg-[#faf9f6] hover:bg-[#efede7] border border-[rgba(23,23,21,0.1)] px-3 py-1.5 rounded-lg self-start transition-colors duration-150 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Reset demo
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Palm Count */}
                <div className="p-4 rounded-xl bg-[#faf9f6] border border-[rgba(23,23,21,0.08)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="palm-count-input"
                      className="text-xs font-medium text-[#171715]"
                    >
                      Date palm count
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
                      className="w-20 text-right text-sm font-medium text-[#0f4c5c] bg-white border border-[rgba(23,23,21,0.16)] rounded-lg px-2 py-1 font-mono-tabular focus:outline-none focus:border-[#0f4c5c]"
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
                  <div className="flex justify-between text-[11px] text-[#736f67] font-mono-tabular">
                    <span>50</span>
                    <span>Default 313</span>
                    <span>1,000+</span>
                  </div>
                </div>

                {/* Worker Language */}
                <div className="p-4 rounded-xl bg-[#faf9f6] border border-[rgba(23,23,21,0.08)] space-y-2.5">
                  <span className="text-xs font-medium text-[#171715] flex items-center gap-2">
                    <Languages className="w-4 h-4 text-[#736f67]" strokeWidth={1.5} />
                    Worker WhatsApp language
                  </span>
                  <div className="grid grid-cols-2 gap-2">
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
                            className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                              active
                                ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                                : "bg-white text-[#52504a] border-[rgba(23,23,21,0.1)] hover:border-[rgba(23,23,21,0.24)] hover:text-[#171715]"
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
                <div className="p-4 rounded-xl bg-[#faf9f6] border border-[rgba(23,23,21,0.08)] space-y-2">
                  <span className="text-xs font-medium text-[#171715] block">
                    Irrigation mode &amp; efficiency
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
                            className={`w-full min-h-[34px] flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                              active
                                ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                                : "bg-white text-[#52504a] border-[rgba(23,23,21,0.1)] hover:border-[rgba(23,23,21,0.24)] hover:text-[#171715]"
                            }`}
                          >
                            <span>{m.label}</span>
                            <span className="font-mono-tabular opacity-90">
                              {m.efficiencyPct}%
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Groundwater Salinity */}
                <div className="p-4 rounded-xl bg-[#faf9f6] border border-[rgba(23,23,21,0.08)] space-y-2">
                  <span className="text-xs font-medium text-[#171715] block">
                    Groundwater salinity (leaching)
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
                            className={`w-full min-h-[34px] flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                              active
                                ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                                : "bg-white text-[#52504a] border-[rgba(23,23,21,0.1)] hover:border-[rgba(23,23,21,0.24)] hover:text-[#171715]"
                            }`}
                          >
                            <span>{s.shortTier}</span>
                            <span className="font-mono-tabular opacity-90">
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
              <div className="rounded-xl border border-[rgba(15,76,92,0.18)] bg-[#f1efe9] p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                  <span className="text-xs font-medium text-[#0f4c5c]">
                    06:00 WhatsApp dispatch preview ({previewMessage.languageLabel})
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[#52504a]">
                    {calc.runtimeMinutes} min · {calc.grossLitresPerTree} L/palm · {calc.savingsPct}% saved
                  </span>
                </div>
                <div
                  key={`${state.language}-${state.mode}-${state.salinity}-${state.palmCount}`}
                  dir={previewMessage.dir}
                  className="bg-[#e8f1f3] border border-[rgba(15,76,92,0.16)] rounded-lg px-4 py-3 text-xs text-[#171715] leading-relaxed whitespace-pre-line cinema-msg-enter"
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
              actionRef={simulatorRef}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-[rgba(23,23,21,0.09)] bg-white mt-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#736f67]">
          <span>
            Team 404: Footprint Not Found · Tatweer Hackathon Edition 2 (Al Dhafra, UAE)
          </span>
          <span className="font-mono-tabular">
            Keys: [1–3] farm · [P] 06:00 push · [M] meter OCR · [S] SOS
          </span>
        </div>
      </footer>
    </div>
  );
}
