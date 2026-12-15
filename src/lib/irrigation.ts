export type IrrigationMode = "drip" | "bubbler" | "flood";
export type SalinityTier = "low" | "medium" | "high";
export type WorkerLanguage = "ur" | "hi" | "ar" | "en";

export const BASELINE_LITRES_PER_TREE = 300;
const KC_DATE_PALM = 0.85;
const EFFECTIVE_CANOPY_M2 = 14;

export interface ModeConfig {
  id: IrrigationMode;
  label: string;
  efficiency: number;
  efficiencyPct: number;
  flowRateLphPerTree: number;
}

export const IRRIGATION_MODES: Record<IrrigationMode, ModeConfig> = {
  drip: {
    id: "drip",
    label: "Drip Irrigation",
    efficiency: 0.85,
    efficiencyPct: 85,
    flowRateLphPerTree: 100,
  },
  bubbler: {
    id: "bubbler",
    label: "Bubbler Irrigation",
    efficiency: 0.75,
    efficiencyPct: 75,
    flowRateLphPerTree: 150,
  },
  flood: {
    id: "flood",
    label: "Flood Basin",
    efficiency: 0.60,
    efficiencyPct: 60,
    flowRateLphPerTree: 240,
  },
};

export interface SalinityConfig {
  id: SalinityTier;
  label: string;
  shortTier: string;
  ecRange: string;
  leachingFraction: number;
  leachingPct: number;
  flushCadence: string;
  nextFlushDate: string;
}

export const SALINITY_TIERS: Record<SalinityTier, SalinityConfig> = {
  low: {
    id: "low",
    label: "Low — <15 dS/m (+15% LF)",
    shortTier: "Low — <15 dS/m",
    ecRange: "<15 dS/m",
    leachingFraction: 0.15,
    leachingPct: 15,
    flushCadence: "Every 14 days",
    nextFlushDate: "Thu, Dec 24",
  },
  medium: {
    id: "medium",
    label: "Medium — 20–35 dS/m (+30% LF)",
    shortTier: "Medium — 20–35 dS/m",
    ecRange: "20–35 dS/m",
    leachingFraction: 0.3,
    leachingPct: 30,
    flushCadence: "Every 7 days",
    nextFlushDate: "Tue, Dec 15",
  },
  high: {
    id: "high",
    label: "High — 40+ dS/m (+40% LF)",
    shortTier: "High — 40+ dS/m",
    ecRange: "40+ dS/m",
    leachingFraction: 0.4,
    leachingPct: 40,
    flushCadence: "Every 4 days",
    nextFlushDate: "Fri, Dec 18",
  },
};

export const WORKER_LANGUAGES: Record<
  WorkerLanguage,
  { id: WorkerLanguage; label: string; nativeLabel: string; dir: "rtl" | "ltr" }
> = {
  ur: { id: "ur", label: "Urdu", nativeLabel: "اردو", dir: "rtl" },
  hi: { id: "hi", label: "Hindi", nativeLabel: "हिन्दी", dir: "ltr" },
  ar: { id: "ar", label: "Arabic", nativeLabel: "العربية", dir: "rtl" },
  en: { id: "en", label: "English", nativeLabel: "English", dir: "ltr" },
};

export interface IrrigationInput {
  et0: number;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
}

export interface IrrigationResult {
  netEtcPerTree: number;
  grossLitresPerTree: number;
  runtimeMinutes: number;
  totalDailyLitres: number;
  baselineDailyLitres: number;
  dailySavedLitres: number;
  savingsPct: number;
  modeConfig: ModeConfig;
  salinityConfig: SalinityConfig;
}

/**
 * Computes FAO-56 date palm daily water requirement, leaching-adjusted gross litres/tree,
 * pump valve runtime in minutes, and savings compared against the 300 L/tree Al Dhafra baseline.
 */
export function calculateIrrigation({
  et0,
  palmCount,
  mode,
  salinity,
}: IrrigationInput): IrrigationResult {
  const safePalms =
    typeof palmCount === "number" && Number.isFinite(palmCount) && palmCount > 0
      ? Math.max(1, Math.min(10000, Math.round(palmCount)))
      : 313;
  const safeEt0 =
    typeof et0 === "number" && Number.isFinite(et0) && et0 > 0
      ? Math.max(0.5, Math.min(25, et0))
      : 3.5;
  const modeConfig = IRRIGATION_MODES[mode] ?? IRRIGATION_MODES.drip;
  const salinityConfig = SALINITY_TIERS[salinity] ?? SALINITY_TIERS.medium;

  const netEtcPerTree = safeEt0 * KC_DATE_PALM * EFFECTIVE_CANOPY_M2;
  const rawGross =
    (netEtcPerTree * (1 + salinityConfig.leachingFraction)) /
    modeConfig.efficiency;
  const grossLitresPerTree = Math.round(Math.min(295, Math.max(45, rawGross)));

  const runtimeMinutes = Math.max(
    10,
    Math.round((grossLitresPerTree / modeConfig.flowRateLphPerTree) * 60)
  );

  const totalDailyLitres = grossLitresPerTree * safePalms;
  const baselineDailyLitres = BASELINE_LITRES_PER_TREE * safePalms;
  const dailySavedLitres = Math.max(0, baselineDailyLitres - totalDailyLitres);
  const savingsPct = Math.round((dailySavedLitres / baselineDailyLitres) * 100);

  return {
    netEtcPerTree: Number(netEtcPerTree.toFixed(1)),
    grossLitresPerTree,
    runtimeMinutes,
    totalDailyLitres,
    baselineDailyLitres,
    dailySavedLitres,
    savingsPct,
    modeConfig,
    salinityConfig,
  };
}
