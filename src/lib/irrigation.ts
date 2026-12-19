export type IrrigationMode = "drip" | "bubbler" | "flood" | "hose";
export type SalinityTier = "tap" | "low" | "medium" | "high";
export type WorkerLanguage = "ur" | "hi" | "ar" | "en";
export type SeasonMode = "winter" | "summer";
export type PumpEnergySource = "electric" | "diesel";

export const BASELINE_LITRES_PER_TREE = 300;
const EFFECTIVE_CANOPY_M2 = 14;

export interface SeasonConfig {
  id: SeasonMode;
  label: string;
  shortLabel: string;
  kc: number;
}

export const SEASON_CONFIG: Record<SeasonMode, SeasonConfig> = {
  winter: {
    id: "winter",
    label: "Winter / Mild (Kc 0.85)",
    shortLabel: "Winter (Kc 0.85)",
    kc: 0.85,
  },
  summer: {
    id: "summer",
    label: "Summer Fruiting (Kc 1.00)",
    shortLabel: "Summer Fruiting (Kc 1.00)",
    kc: 1.0,
  },
};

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
    efficiency: 0.6,
    efficiencyPct: 60,
    flowRateLphPerTree: 240,
  },
  hose: {
    id: "hose",
    label: "Garden Hose",
    efficiency: 0.7,
    efficiencyPct: 70,
    flowRateLphPerTree: 600, // 10 L/min default hose flow
  },
};

export interface SalinityConfig {
  id: SalinityTier;
  label: string;
  shortTier: string;
  ecRange: string;
  leachingFraction: number;
  leachingPct: number;
  /** Real extra water vs tap water: 1/(1-LF) - 1, rounded. */
  extraWaterPct: number;
  flushCadence: string;
  flushCadenceDays: number;
  nextFlushDate: string;
}

/**
 * Computes a dynamic upcoming salt-leaching flush date from `referenceDate + flushCadenceDays`.
 * Returns "Not needed" when flushCadenceDays <= 0 (e.g. Tap water).
 */
export function computeNextFlushDate(
  flushCadenceDays: number,
  referenceDate: Date = new Date()
): string {
  if (flushCadenceDays <= 0) {
    return "Not needed (Tap water)";
  }
  const days = Math.max(1, Math.round(flushCadenceDays));
  const target = new Date(referenceDate.getTime() + days * 24 * 60 * 60 * 1000);
  return target.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export const SALINITY_TIERS: Record<SalinityTier, SalinityConfig> = {
  tap: {
    id: "tap",
    label: "Tap water — No salt flush needed",
    shortTier: "Tap water (no extra salt flush)",
    ecRange: "<1 dS/m",
    leachingFraction: 0,
    leachingPct: 0,
    extraWaterPct: 0,
    flushCadence: "No salt flush needed",
    flushCadenceDays: 0,
    get nextFlushDate() {
      return computeNextFlushDate(0);
    },
  },
  low: {
    id: "low",
    label: "Low salt — about +18% extra water to flush salt",
    shortTier: "Low salt (<15 dS/m)",
    ecRange: "<15 dS/m",
    leachingFraction: 0.15,
    leachingPct: 15,
    extraWaterPct: 18,
    flushCadence: "Every 14 days",
    flushCadenceDays: 14,
    get nextFlushDate() {
      return computeNextFlushDate(14);
    },
  },
  medium: {
    id: "medium",
    label: "Medium salt — about +43% extra water to flush salt",
    shortTier: "Medium salt (20–35 dS/m)",
    ecRange: "20–35 dS/m",
    leachingFraction: 0.3,
    leachingPct: 30,
    extraWaterPct: 43,
    flushCadence: "Every 7 days",
    flushCadenceDays: 7,
    get nextFlushDate() {
      return computeNextFlushDate(7);
    },
  },
  high: {
    id: "high",
    label: "High salt — about +67% extra water to flush salt",
    shortTier: "High salt (40+ dS/m)",
    ecRange: "40+ dS/m",
    leachingFraction: 0.4,
    leachingPct: 40,
    extraWaterPct: 67,
    flushCadence: "Every 4 days",
    flushCadenceDays: 4,
    get nextFlushDate() {
      return computeNextFlushDate(4);
    },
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
  season?: SeasonMode;
  emitterFlowLphPerTree?: number | null;
  hoseLitresPerMin?: number | null;
  referenceDate?: Date;
}

export interface IrrigationResult {
  netEtcPerTree: number;
  grossLitresPerTree: number;
  runtimeMinutes: number;
  baselineRuntimeMinutes: number;
  dailySavedRuntimeMinutes: number;
  effectiveFlowLphPerTree: number;
  season: SeasonMode;
  kc: number;
  peakSummerDeficitWarning: boolean;
  totalDailyLitres: number;
  baselineDailyLitres: number;
  dailySavedLitres: number;
  savingsPct: number;
  nextFlushDate: string;
  modeConfig: ModeConfig;
  salinityConfig: SalinityConfig;
}

/**
 * Computes FAO-56 date palm daily water requirement using the Ayers & Westcot
 * leaching requirement divisor `1 / (1 - LF)`:
 *   grossLitresPerTree = (ETc / (1 - LF)) / efficiency
 *
 * When `salinity === "tap"`, LF = 0 so the leaching step is skipped completely.
 * When `mode === "hose"`, `hoseLitresPerMin` converts minutes directly into litres.
 * No artificial 295 L cap is applied: peak summer ET0 (10–12 mm/day) can exceed
 * the 300 L/palm baseline, setting `peakSummerDeficitWarning: true`.
 */
export function calculateIrrigation({
  et0,
  palmCount,
  mode,
  salinity,
  season = "winter",
  emitterFlowLphPerTree,
  hoseLitresPerMin,
  referenceDate,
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
  const baseSalinity = SALINITY_TIERS[salinity] ?? SALINITY_TIERS.medium;
  const nextFlushDate = computeNextFlushDate(
    baseSalinity.flushCadenceDays,
    referenceDate
  );
  const salinityConfig: SalinityConfig = {
    ...baseSalinity,
    nextFlushDate,
  };

  const seasonCfg = SEASON_CONFIG[season] ?? SEASON_CONFIG.winter;
  const kc = seasonCfg.kc;

  const netEtcPerTree = safeEt0 * kc * EFFECTIVE_CANOPY_M2;
  // FAO-56 / Ayers & Westcot leaching requirement: gross = (ETc / (1 - LF)) / efficiency
  // Tap water has leachingFraction = 0, cleanly skipping the leaching step.
  const rawGross =
    netEtcPerTree /
    (1 - salinityConfig.leachingFraction) /
    modeConfig.efficiency;
  const grossLitresPerTree = Math.round(Math.max(45, rawGross));
  const peakSummerDeficitWarning =
    grossLitresPerTree > BASELINE_LITRES_PER_TREE;

  let effectiveFlowLphPerTree: number;
  if (mode === "hose") {
    const safeLpm =
      typeof hoseLitresPerMin === "number" &&
      Number.isFinite(hoseLitresPerMin) &&
      hoseLitresPerMin >= 1 &&
      hoseLitresPerMin <= 60
        ? hoseLitresPerMin
        : 10;
    effectiveFlowLphPerTree = Math.round(safeLpm * 60);
  } else if (
    typeof emitterFlowLphPerTree === "number" &&
    Number.isFinite(emitterFlowLphPerTree) &&
    emitterFlowLphPerTree >= 20 &&
    emitterFlowLphPerTree <= 500
  ) {
    effectiveFlowLphPerTree = Math.round(emitterFlowLphPerTree);
  } else {
    effectiveFlowLphPerTree = modeConfig.flowRateLphPerTree;
  }

  const minRuntime = mode === "hose" ? 1 : 10;
  const runtimeMinutes = Math.max(
    minRuntime,
    Math.round((grossLitresPerTree / effectiveFlowLphPerTree) * 60)
  );
  const baselineRuntimeMinutes = Math.max(
    minRuntime,
    Math.round((BASELINE_LITRES_PER_TREE / effectiveFlowLphPerTree) * 60)
  );
  const dailySavedRuntimeMinutes = Math.max(
    0,
    baselineRuntimeMinutes - runtimeMinutes
  );

  const totalDailyLitres = grossLitresPerTree * safePalms;
  const baselineDailyLitres = BASELINE_LITRES_PER_TREE * safePalms;
  const dailySavedLitres = Math.max(0, baselineDailyLitres - totalDailyLitres);
  const savingsPct = Math.round((dailySavedLitres / baselineDailyLitres) * 100);

  return {
    netEtcPerTree: Number(netEtcPerTree.toFixed(1)),
    grossLitresPerTree,
    runtimeMinutes,
    baselineRuntimeMinutes,
    dailySavedRuntimeMinutes,
    effectiveFlowLphPerTree,
    season: seasonCfg.id,
    kc,
    peakSummerDeficitWarning,
    totalDailyLitres,
    baselineDailyLitres,
    dailySavedLitres,
    savingsPct,
    nextFlushDate,
    modeConfig,
    salinityConfig,
  };
}

export interface PumpEnergyInput {
  dailySavedRuntimeMinutes: number;
  pumpKw: number;
  energySource: PumpEnergySource;
  electricTariffAedPerKwh?: number;
  dieselPriceAedPerLitre?: number;
}

export interface PumpEnergyResult {
  dailySavedHours: number;
  monthlySavedHours: number;
  monthlySavedKwh: number;
  monthlySavedDieselLitres: number;
  monthlySavingsAed: number;
  annualSavingsAed: number;
}

export const DEFAULT_PUMP_KW = 15;
export const DEFAULT_UAE_AGRI_TARIFF_AED = 0.075; // AED/kWh (Abu Dhabi agricultural electricity tariff)
export const DEFAULT_UAE_DIESEL_AED = 2.9; // AED/L diesel generator equivalent
const DIESEL_LITRES_PER_KWH = 0.3;

/**
 * Estimates direct monthly & annual borehole pump energy savings (AED) from reduced daily
 * pump runtime hours. Private Abu Dhabi farm boreholes have no volumetric water tariff, so
 * pump electricity/diesel savings represent the farmer's immediate direct cash ROI.
 */
export function calculatePumpEnergySavings({
  dailySavedRuntimeMinutes,
  pumpKw,
  energySource,
  electricTariffAedPerKwh = DEFAULT_UAE_AGRI_TARIFF_AED,
  dieselPriceAedPerLitre = DEFAULT_UAE_DIESEL_AED,
}: PumpEnergyInput): PumpEnergyResult {
  const safeKw =
    typeof pumpKw === "number" && Number.isFinite(pumpKw) && pumpKw > 0
      ? Math.max(1, Math.min(250, pumpKw))
      : DEFAULT_PUMP_KW;
  const dailySavedHours = Math.max(0, dailySavedRuntimeMinutes) / 60;
  const monthlySavedHours = dailySavedHours * 30;
  const monthlySavedKwh = monthlySavedHours * safeKw;
  const monthlySavedDieselLitres = monthlySavedKwh * DIESEL_LITRES_PER_KWH;

  const monthlySavingsAed =
    energySource === "diesel"
      ? monthlySavedDieselLitres * dieselPriceAedPerLitre
      : monthlySavedKwh * electricTariffAedPerKwh;

  return {
    dailySavedHours: Number(dailySavedHours.toFixed(2)),
    monthlySavedHours: Number(monthlySavedHours.toFixed(1)),
    monthlySavedKwh: Math.round(monthlySavedKwh),
    monthlySavedDieselLitres: Math.round(monthlySavedDieselLitres),
    monthlySavingsAed: Math.round(monthlySavingsAed),
    annualSavingsAed: Math.round(monthlySavingsAed * 12),
  };
}
