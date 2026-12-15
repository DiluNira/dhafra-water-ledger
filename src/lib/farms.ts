import {
  BASELINE_LITRES_PER_TREE,
  IrrigationMode,
  SalinityTier,
  WorkerLanguage,
  calculateIrrigation,
} from "./irrigation";

export interface FarmProfile {
  id: string;
  name: string;
  location: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  workerName: string;
  workerPhone: string;
  meterId: string;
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
  isOcrVerified: boolean;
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
    location: "Mezaira'a, Liwa Oasis",
    palmCount: 313,
    mode: "drip",
    salinity: "high",
    language: "ur",
    workerName: "Tariq Mahmood",
    workerPhone: "+971 50 482 1930",
    meterId: "LIWA-MZR-0313",
    baseVerifiedSaved30d: 1890000,
    baseSavedPct: 68,
  },
  {
    id: "al-mansoori",
    name: "Al Mansoori Oasis Farm — Qasr Al Sarab Rd",
    location: "Qasr Al Sarab Corridor, Liwa",
    palmCount: 420,
    mode: "bubbler",
    salinity: "medium",
    language: "hi",
    workerName: "Rajesh Kumar",
    workerPhone: "+971 52 819 4402",
    meterId: "LIWA-QSR-0420",
    baseVerifiedSaved30d: 2410000,
    baseSavedPct: 64,
  },
  {
    id: "al-dhaheri",
    name: "Al Dhaheri Heritage Grove — Arada, Al Dhafra",
    location: "Arada, Al Dhafra",
    palmCount: 215,
    mode: "flood",
    salinity: "high",
    language: "ar",
    workerName: "Saeed Al-Harbi",
    workerPhone: "+971 55 304 7718",
    meterId: "DHAF-ARD-0215",
    baseVerifiedSaved30d: 1085000,
    baseSavedPct: 56,
  },
];

export const LIWA_SPARE_MATCH: SparePartMatch = {
  supplierName: "Al Dhafra Agri Hardware — Mezaira'a Souq",
  distanceLabel: "6.4 km away",
  etaMinutes: 14,
  partName: '2" Schedule-80 PVC Ball Valve + PTFE Seal',
  priceAed: 38,
  neighborBackup: "Al Qubaisi Neighbor Farm (2.1 km) — 2 spare couplings available",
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

  // Deterministic variance factor around FAO-56 recommended (actual OCR readings ~97%-105% of recommended)
  const actualVariance = [
    1.03, 1.01, 0.99, 1.04, 1.02, 0.98, 1.01, 1.0, 0.97, 1.02,
    1.01, 0.99, 1.03, 1.0, 0.98, 1.02, 1.01, 0.99, 0.97, 1.0,
    1.02, 0.98, 0.99, 1.01, 1.0, 0.98, 1.02, 1.01, 0.99, 1.0,
  ];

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

    return {
      day: dayNum,
      dateLabel,
      baselineLitres,
      recommendedLitres,
      verifiedActualLitres,
      baselinePerTree: BASELINE_LITRES_PER_TREE,
      recommendedPerTree: dayCalc.grossLitresPerTree,
      actualPerTree,
      isOcrVerified: dayNum % 7 === 2 || (isToday && typeof ocrOverrideTodayLitres === "number"),
    };
  });
}

export function getInitialChatMessages(farm: FarmProfile): ChatMessage[] {
  return [
    {
      id: `init-1-${farm.id}`,
      sender: "assistant",
      senderLabel: "Dhafra Water Ledger Bot",
      timestamp: "06:00",
      dir: farm.language === "ar" ? "rtl" : farm.language === "ur" ? "rtl" : "ltr",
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
