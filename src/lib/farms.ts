import {
  BASELINE_LITRES_PER_TREE,
  IrrigationMode,
  SalinityTier,
  SeasonMode,
  WorkerLanguage,
  calculateIrrigation,
} from "./irrigation";

const RAW_PUBLIC_ADMIN_WHATSAPP =
  (typeof process !== "undefined" &&
    process.env?.NEXT_PUBLIC_ADMIN_WHATSAPP?.trim()) ||
  "+971 50 000 0000";

const RESOLVED_ADMIN_DIGITS =
  RAW_PUBLIC_ADMIN_WHATSAPP.replace(/\D/g, "").length >= 7
    ? RAW_PUBLIC_ADMIN_WHATSAPP.replace(/\D/g, "")
    : "971500000000";

/** Configurable Admin / Farm Operations WhatsApp Business number (defaults to synthetic placeholder) */
export const ADMIN_WHATSAPP_NUMBER = `+${RESOLVED_ADMIN_DIGITS}`;
export const ADMIN_WHATSAPP_DISPLAY = RAW_PUBLIC_ADMIN_WHATSAPP;
export const ADMIN_WHATSAPP_WA_ID = RESOLVED_ADMIN_DIGITS;

export const DEFAULT_FARM_ID = "al-mazrouei";

/**
 * Strips formatting from a phone number to produce a clean `wa.me` digit string.
 * Falls back to the configured Admin WhatsApp Business number if input is empty/too short.
 */
export function normalizeWhatsAppDigits(phone?: string): string {
  if (!phone) return ADMIN_WHATSAPP_WA_ID;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : ADMIN_WHATSAPP_WA_ID;
}

export type FarmDataSource = "real" | "simulated" | "test";

export interface FarmProfile {
  id: string;
  name: string;
  shortName: string;
  location: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  soilSalinityDsM: number;
  language: WorkerLanguage;
  workerName: string;
  workerPhone: string;
  adminWhatsApp: string;
  whatsappStatus: "connected" | "scheduled" | "attention";
  lastSyncLabel: string;
  meterId: string;
  baseRegisterM3: number;
  baseVerifiedSaved30d: number;
  baseSavedPct: number;
  dataSource: FarmDataSource;
}

/**
 * Identifies household balcony UX usability testers so they are NEVER routed
 * through the Al Dhafra date-palm borehole calculator or default farm selector.
 */
export function isHouseholdTesterFarm(
  farm: Pick<FarmProfile, "id" | "meterId">
): boolean {
  return (
    farm.id.startsWith("tester-balcony") || farm.meterId.startsWith("NO-METER")
  );
}

/**
 * Selects the default operational Al Dhafra date farm (`al-mazrouei`) on initial load.
 */
export function getDefaultOperationalFarm(farms: FarmProfile[]): FarmProfile {
  return (
    farms.find((f) => f.id === DEFAULT_FARM_ID) ??
    farms.find((f) => !isHouseholdTesterFarm(f)) ??
    PRELOADED_FARMS.find((f) => f.id === DEFAULT_FARM_ID) ??
    PRELOADED_FARMS[0]
  );
}

export interface SparePartMatch {
  id: string;
  supplierName: string;
  town: string;
  distanceLabel: string;
  etaMinutes: number;
  partName: string;
  priceAed: number;
  stockNote: string;
  neighborBackup: string;
  isDemoCatalog: boolean;
}

export interface LedgerDayPoint {
  day: number;
  dateLabel: string;
  baselineLitres: number;
  recommendedLitres: number;
  verifiedActualLitres: number;
  baselinePerTree: number;
  recommendedPerTree: number;
  actualPerTree: number;
  salinityDsM: number;
  isOcrVerified: boolean;
}

export interface MeterOcrRecord {
  id: string;
  farmId: string;
  dateLabel: string;
  meterId: string;
  registerM3: number;
  dailyFlowLitres: number;
  savedLitres: number;
  confidencePct: number;
  source: "WhatsApp Photo" | "Manual Simulator" | "Live Vision OCR" | "Client OCR / Manual";
  status: "verified" | "flagged";
}

export interface SosDispatchRecord {
  id: string;
  farmId: string;
  farmName: string;
  timestamp: string;
  issue: string;
  zone: string;
  status: "active" | "resolved";
  spareMatch: SparePartMatch;
  resolvedAt?: string;
}

export type ChatAttachmentType = "meter_ocr" | "broken_valve";

export interface ChatMessage {
  id: string;
  sender: "assistant" | "worker";
  senderLabel: string;
  timestamp: string;
  text: string;
  dir: "rtl" | "ltr";
  attachment?: {
    type: ChatAttachmentType;
    title: string;
    subtitle: string;
    badge: string;
  };
  spareMatch?: SparePartMatch;
}

/**
 * Preloaded Al Dhafra operational demo farms (default: Al Mazrouei Date Farm)
 * plus 2 household balcony UX usability test logs separated onto /farms.
 */
export const PRELOADED_FARMS: FarmProfile[] = [
  {
    id: "al-mazrouei",
    name: "Al Mazrouei Date Farm — Mezaira'a, Liwa",
    shortName: "Al Mazrouei Farm",
    location: "Mezaira'a, Liwa Oasis",
    palmCount: 313,
    mode: "drip",
    salinity: "high",
    soilSalinityDsM: 42.4,
    language: "ur",
    workerName: "Demo Worker",
    workerPhone: "+971 50 000 0000",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Today 06:58",
    meterId: "DEMO-METER-01",
    baseRegisterM3: 4892.4,
    baseVerifiedSaved30d: 1890000,
    baseSavedPct: 68,
    dataSource: "simulated",
  },
  {
    id: "al-mansoori",
    name: "Al Mansoori Oasis Farm — Qasr Al Sarab Rd",
    shortName: "Al Mansoori Farm",
    location: "Qasr Al Sarab Corridor, Liwa",
    palmCount: 420,
    mode: "bubbler",
    salinity: "medium",
    soilSalinityDsM: 28.6,
    language: "hi",
    workerName: "Demo Worker 2",
    workerPhone: "+971 50 000 0001",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Today 06:44",
    meterId: "DEMO-METER-02",
    baseRegisterM3: 6341.8,
    baseVerifiedSaved30d: 2410000,
    baseSavedPct: 64,
    dataSource: "simulated",
  },
  {
    id: "tester-balcony-1",
    name: "Household balcony garden - Tester 1 (14 pots)",
    shortName: "Balcony Garden — Tester 1",
    location: "UAE household balcony (UX usability test only — not an Al Dhafra date farm)",
    palmCount: 14,
    mode: "drip",
    salinity: "low",
    soilSalinityDsM: 2.0,
    language: "en",
    workerName: "Household tester 1",
    workerPhone: "+971 50 000 0002",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Today",
    meterId: "NO-METER-T1",
    baseRegisterM3: 0.4,
    baseVerifiedSaved30d: 180,
    baseSavedPct: 45,
    dataSource: "real",
  },
  {
    id: "tester-balcony-2",
    name: "Household balcony garden - Tester 2 (22 plants)",
    shortName: "Balcony Garden — Tester 2",
    location: "UAE household balcony (UX usability test only — not an Al Dhafra date farm)",
    palmCount: 22,
    mode: "drip",
    salinity: "low",
    soilSalinityDsM: 2.0,
    language: "en",
    workerName: "Household tester 2",
    workerPhone: "+971 50 000 0003",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Today",
    meterId: "NO-METER-T2",
    baseRegisterM3: 0.7,
    baseVerifiedSaved30d: 290,
    baseSavedPct: 48,
    dataSource: "real",
  },
];

/**
 * Multi-supplier Al Dhafra / Liwa agricultural hardware directory (Demo Catalog).
 * Clearly badged as demo catalog in UI and WhatsApp replies.
 */
export const LIWA_SUPPLIER_DIRECTORY: SparePartMatch[] = [
  {
    id: "sup-mezairaa",
    supplierName: "Al Dhafra Agri Hardware — Mezaira'a Souq",
    town: "Mezaira'a, Liwa",
    distanceLabel: "6.4 km away",
    etaMinutes: 14,
    partName: '2" Schedule-80 PVC Ball Valve + PTFE Seal',
    priceAed: 38,
    stockNote: "12 units in demo catalog · Open 06:30–20:00",
    neighborBackup:
      "Al Mansoori Neighbor Farm (2.1 km) — 2 spare couplings available",
    isDemoCatalog: true,
  },
  {
    id: "sup-madinat-zayed",
    supplierName: "Al Gharbia Irrigation & Pump Trading — Madinat Zayed",
    town: "Madinat Zayed Industrial Zone",
    distanceLabel: "41.8 km away",
    etaMinutes: 36,
    partName: '2" Heavy-Duty Brass Gate Valve + 63mm HDPE Compression Coupling',
    priceAed: 74,
    stockNote: "Full borehole pump & mainline fittings · Open 07:00–21:00",
    neighborBackup:
      "Al Dhaheri Co-op Shed (11.5 km) — spare 63mm gaskets on shelf",
    isDemoCatalog: true,
  },
  {
    id: "sup-ghayathi",
    supplierName: "Western Oasis Drip & Borehole Depot — Ghayathi",
    town: "Ghayathi Agri-Market",
    distanceLabel: "58.2 km away",
    etaMinutes: 48,
    partName: '2" uPVC Solenoid-Ready Ball Valve + Pressure Relief Tee',
    priceAed: 52,
    stockNote: "Drip emitters, sub-main valves & flush filters · Open 07:00–19:30",
    neighborBackup:
      "Liwa Crescent Water Depot (19.0 km) — emergency clamp kit available",
    isDemoCatalog: true,
  },
];

export const LIWA_SPARE_MATCH: SparePartMatch = LIWA_SUPPLIER_DIRECTORY[0];

/**
 * Generates deterministic 30-day ledger points without random values to prevent SSR hydration drift.
 */
export function generate30DayLedger(
  farm: Pick<FarmProfile, "palmCount" | "mode" | "salinity">,
  et0: number,
  ocrOverrideTodayLitres?: number,
  season: SeasonMode = "winter",
  emitterFlowLphPerTree?: number | null
): LedgerDayPoint[] {
  const calc = calculateIrrigation({
    et0,
    palmCount: farm.palmCount,
    mode: farm.mode,
    salinity: farm.salinity,
    season,
    emitterFlowLphPerTree,
  });

  const baseEt0Wave = [
    4.6, 4.5, 4.4, 4.7, 4.8, 4.5, 4.3, 4.2, 4.4, 4.6,
    4.5, 4.3, 4.1, 4.0, 4.2, 4.4, 4.3, 4.1, 3.9, 4.0,
    4.2, 4.1, 3.9, 3.8, 4.0, 4.1, 4.3, 4.4, 4.6, et0,
  ];

  const actualVariance = [
    1.03, 1.01, 0.99, 1.04, 1.02, 0.98, 1.01, 1.0, 0.97, 1.02,
    1.01, 0.99, 1.03, 1.0, 0.98, 1.02, 1.01, 0.99, 0.97, 1.0,
    1.02, 0.98, 0.99, 1.01, 1.0, 0.98, 1.02, 1.01, 0.99, 1.0,
  ];

  const baseSalinity =
    farm.salinity === "tap"
      ? 0.6
      : farm.salinity === "high"
        ? 42.0
        : farm.salinity === "medium"
          ? 27.5
          : 12.6;

  return baseEt0Wave.map((dayEt0, idx) => {
    const dayNum = idx + 1;
    const isToday = dayNum === 30;
    const dayCalc = isToday
      ? calc
      : calculateIrrigation({
          et0: dayEt0,
          palmCount: farm.palmCount,
          mode: farm.mode,
          salinity: farm.salinity,
          season,
          emitterFlowLphPerTree,
        });

    const baselineLitres = dayCalc.baselineDailyLitres;
    const recommendedLitres = dayCalc.totalDailyLitres;
    const verifiedActualLitres =
      isToday && typeof ocrOverrideTodayLitres === "number"
        ? ocrOverrideTodayLitres
        : Math.round(recommendedLitres * actualVariance[idx]);

    const dateLabel = isToday ? "Today" : `D-${30 - dayNum}`;
    const actualPerTree = Math.round(verifiedActualLitres / farm.palmCount);
    const flushDip =
      farm.salinity === "tap"
        ? 0
        : dayNum % 4 === 0
          ? -1.4
          : (idx % 3) * 0.4;
    const salinityDsM = Number((baseSalinity + flushDip).toFixed(1));

    return {
      day: dayNum,
      dateLabel,
      baselineLitres,
      recommendedLitres,
      verifiedActualLitres,
      baselinePerTree: BASELINE_LITRES_PER_TREE,
      recommendedPerTree: dayCalc.grossLitresPerTree,
      actualPerTree,
      salinityDsM,
      isOcrVerified:
        dayNum % 7 === 2 ||
        (isToday && typeof ocrOverrideTodayLitres === "number"),
    };
  });
}

export function getInitialOcrRecords(farm: FarmProfile): MeterOcrRecord[] {
  const calc = calculateIrrigation({
    et0: 3.5,
    palmCount: farm.palmCount,
    mode: farm.mode,
    salinity: farm.salinity,
  });
  const dailyFlow = calc.totalDailyLitres;
  const saved = calc.dailySavedLitres;
  const weeklyM3 = Math.max(0.2, Number(((dailyFlow * 7) / 1000).toFixed(1)));

  return [
    {
      id: `ocr-init-1-${farm.id}`,
      farmId: farm.id,
      dateLabel: "Fri, Dec 11",
      meterId: farm.meterId,
      registerM3: Math.max(
        0.1,
        Number((farm.baseRegisterM3 - weeklyM3 * 0.15).toFixed(1))
      ),
      dailyFlowLitres: Math.round(dailyFlow * 1.01),
      savedLitres: Math.max(
        0,
        calc.baselineDailyLitres - Math.round(dailyFlow * 1.01)
      ),
      confidencePct: 99.2,
      source: "WhatsApp Photo",
      status: "verified",
    },
    {
      id: `ocr-init-2-${farm.id}`,
      farmId: farm.id,
      dateLabel: "Fri, Dec 04",
      meterId: farm.meterId,
      registerM3: Math.max(
        0.1,
        Number((farm.baseRegisterM3 - weeklyM3 * 1.15).toFixed(1))
      ),
      dailyFlowLitres: Math.round(dailyFlow * 0.99),
      savedLitres: Math.max(
        0,
        calc.baselineDailyLitres - Math.round(dailyFlow * 0.99)
      ),
      confidencePct: 98.7,
      source: "WhatsApp Photo",
      status: "verified",
    },
    {
      id: `ocr-init-3-${farm.id}`,
      farmId: farm.id,
      dateLabel: "Fri, Nov 27",
      meterId: farm.meterId,
      registerM3: Math.max(
        0.1,
        Number((farm.baseRegisterM3 - weeklyM3 * 2.15).toFixed(1))
      ),
      dailyFlowLitres: dailyFlow,
      savedLitres: saved,
      confidencePct: 99.4,
      source: "WhatsApp Photo",
      status: "verified",
    },
  ];
}

export function getInitialChatMessages(farm: FarmProfile): ChatMessage[] {
  const calc = calculateIrrigation({
    et0: 3.5,
    palmCount: farm.palmCount,
    mode: farm.mode,
    salinity: farm.salinity,
  });
  return [
    {
      id: `init-1-${farm.id}`,
      sender: "assistant",
      senderLabel: `Dhafra Water Ledger (${ADMIN_WHATSAPP_DISPLAY})`,
      timestamp: "06:00",
      dir: farm.language === "ar" || farm.language === "ur" ? "rtl" : "ltr",
      text:
        farm.language === "ur"
          ? `السلام علیکم ${farm.workerName} — ${farm.name}\nآج والو چلائیں: ${calc.runtimeMinutes} منٹ (${calc.grossLitresPerTree} لیٹر/درخت)۔ بند کرنے پر 1 لکھیں۔`
          : farm.language === "hi"
            ? `नमस्ते ${farm.workerName} — ${farm.name}\nआज वाल्व चलाएं: ${calc.runtimeMinutes} मिनट (${calc.grossLitresPerTree} L/पेड़)। बंद होने पर 1 भेजें।`
            : farm.language === "ar"
              ? `السلام عليكم ${farm.workerName} — ${farm.name}\nتشغيل المحبس اليوم: ${calc.runtimeMinutes} دقيقة (${calc.grossLitresPerTree} لتر/نخلة). أرسل 1 عند الإغلاق.`
              : `06:00 Schedule for ${farm.workerName} — ${farm.name}\nRun main valve today: ${calc.runtimeMinutes} min (${calc.grossLitresPerTree} L/palm). Reply 1 when closed.`,
    },
    {
      id: `init-2-${farm.id}`,
      sender: "worker",
      senderLabel: farm.workerName,
      timestamp: "06:58",
      dir: "ltr",
      text: "1 — Valve Zone A+B closed on schedule.",
    },
  ];
}
