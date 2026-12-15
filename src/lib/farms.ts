import {
  BASELINE_LITRES_PER_TREE,
  IrrigationMode,
  SalinityTier,
  WorkerLanguage,
  calculateIrrigation,
} from "./irrigation";

/** Live Admin / Farm Operations WhatsApp Business number */
export const ADMIN_WHATSAPP_NUMBER = "+971569366806";
export const ADMIN_WHATSAPP_DISPLAY = "+971 56 936 6806";
export const ADMIN_WHATSAPP_WA_ID = "971569366806";

/**
 * Strips formatting from a phone number to produce a clean `wa.me` digit string.
 * Falls back to the live Admin WhatsApp Business number if input is empty/too short.
 */
export function normalizeWhatsAppDigits(phone?: string): string {
  if (!phone) return ADMIN_WHATSAPP_WA_ID;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : ADMIN_WHATSAPP_WA_ID;
}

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
}

export interface SparePartMatch {
  supplierName: string;
  distanceLabel: string;
  etaMinutes: number;
  partName: string;
  priceAed: number;
  neighborBackup: string;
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
  source: "WhatsApp Photo" | "Manual Simulator";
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
  },
  {
    id: "al-mansoori",
    name: "Al Mansoori Oasis Farm — Qasr Al Sarab Rd",
    shortName: "Al Mansoori Oasis",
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
  },
  {
    id: "al-dhaheri",
    name: "Al Dhaheri Heritage Grove — Arada, Al Dhafra",
    shortName: "Al Dhaheri Grove",
    location: "Arada, Al Dhafra",
    palmCount: 215,
    mode: "flood",
    salinity: "high",
    soilSalinityDsM: 44.1,
    language: "ar",
    workerName: "Demo Worker 3",
    workerPhone: "+971 50 000 0002",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Today 07:12",
    meterId: "DEMO-METER-03",
    baseRegisterM3: 3218.5,
    baseVerifiedSaved30d: 1085000,
    baseSavedPct: 56,
  },
  {
    id: "al-qubaisi",
    name: "Al Qubaisi Palm Estate — Hameem, Liwa",
    shortName: "Al Qubaisi Estate",
    location: "Hameem, Liwa Crescent",
    palmCount: 380,
    mode: "drip",
    salinity: "low",
    soilSalinityDsM: 12.8,
    language: "en",
    workerName: "Demo Worker 4",
    workerPhone: "+971 50 000 0003",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "connected",
    lastSyncLabel: "Today 06:39",
    meterId: "DEMO-METER-04",
    baseRegisterM3: 5104.2,
    baseVerifiedSaved30d: 2540000,
    baseSavedPct: 74,
  },
  {
    id: "al-suwaidi",
    name: "Al Suwaidi Desert Orchard — Madinat Zayed",
    shortName: "Al Suwaidi Orchard",
    location: "Madinat Zayed, Al Dhafra",
    palmCount: 265,
    mode: "bubbler",
    salinity: "medium",
    soilSalinityDsM: 24.3,
    language: "ur",
    workerName: "Demo Worker 5",
    workerPhone: "+971 50 000 0004",
    adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
    whatsappStatus: "scheduled",
    lastSyncLabel: "Yesterday 18:10",
    meterId: "DEMO-METER-05",
    baseRegisterM3: 3980.9,
    baseVerifiedSaved30d: 1515000,
    baseSavedPct: 63,
  },
];

export const LIWA_SPARE_MATCH: SparePartMatch = {
  supplierName: "Al Dhafra Agri Hardware — Mezaira'a Souq",
  distanceLabel: "6.4 km away",
  etaMinutes: 14,
  partName: '2" Schedule-80 PVC Ball Valve + PTFE Seal',
  priceAed: 38,
  neighborBackup:
    "Al Qubaisi Neighbor Farm (2.1 km) — 2 spare couplings available",
};

/**
 * Generates deterministic 30-day ledger points without random values to prevent SSR hydration drift.
 */
export function generate30DayLedger(
  farm: Pick<FarmProfile, "palmCount" | "mode" | "salinity">,
  et0: number,
  ocrOverrideTodayLitres?: number
): LedgerDayPoint[] {
  const calc = calculateIrrigation({
    et0,
    palmCount: farm.palmCount,
    mode: farm.mode,
    salinity: farm.salinity,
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
    farm.salinity === "high" ? 42.0 : farm.salinity === "medium" ? 27.5 : 12.6;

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
        });

    const baselineLitres = dayCalc.baselineDailyLitres;
    const recommendedLitres = dayCalc.totalDailyLitres;
    const verifiedActualLitres =
      isToday && typeof ocrOverrideTodayLitres === "number"
        ? ocrOverrideTodayLitres
        : Math.round(recommendedLitres * actualVariance[idx]);

    const dateLabel = isToday ? "Today" : `D-${30 - dayNum}`;
    const actualPerTree = Math.round(verifiedActualLitres / farm.palmCount);
    // Slight deterministic salinity dip on leaching flush days
    const flushDip = dayNum % 4 === 0 ? -1.4 : (idx % 3) * 0.4;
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

  return [
    {
      id: `ocr-init-1-${farm.id}`,
      farmId: farm.id,
      dateLabel: "Fri, Dec 11",
      meterId: farm.meterId,
      registerM3: Number((farm.baseRegisterM3 - 28.4).toFixed(1)),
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
      registerM3: Number((farm.baseRegisterM3 - 231.6).toFixed(1)),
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
      registerM3: Number((farm.baseRegisterM3 - 442.0).toFixed(1)),
      dailyFlowLitres: dailyFlow,
      savedLitres: saved,
      confidencePct: 99.4,
      source: "WhatsApp Photo",
      status: "verified",
    },
  ];
}

export function getInitialChatMessages(farm: FarmProfile): ChatMessage[] {
  return [
    {
      id: `init-1-${farm.id}`,
      sender: "assistant",
      senderLabel: `Dhafra Water Ledger (${ADMIN_WHATSAPP_DISPLAY})`,
      timestamp: "06:00",
      dir: farm.language === "ar" || farm.language === "ur" ? "rtl" : "ltr",
      text:
        farm.language === "ur"
          ? `السلام علیکم ${farm.workerName} — ${farm.name}\nآج والو چلائیں: 55 منٹ (94 لیٹر/درخت)۔ بند کرنے پر 1 لکھیں۔`
          : farm.language === "hi"
            ? `नमस्ते ${farm.workerName} — ${farm.name}\nआज वाल्व चलाएं: 55 मिनट (94 L/पेड़)। बंद होने पर 1 भेजें।`
            : farm.language === "ar"
              ? `السلام عليكم ${farm.workerName} — ${farm.name}\nتشغيل المحبس اليوم: 55 دقيقة (94 لتر/نخلة). أرسل 1 عند الإغلاق.`
              : `06:00 Schedule for ${farm.workerName} — ${farm.name}\nRun main valve today: 55 min (94 L/palm). Reply 1 when closed.`,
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
