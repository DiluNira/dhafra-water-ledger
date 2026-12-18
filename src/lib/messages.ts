import {
  IrrigationMode,
  IrrigationResult,
  SalinityTier,
  WorkerLanguage,
  WORKER_LANGUAGES,
} from "./irrigation";
import {
  ADMIN_WHATSAPP_DISPLAY,
  ADMIN_WHATSAPP_NUMBER,
  ADMIN_WHATSAPP_WA_ID,
  normalizeWhatsAppDigits,
} from "./farms";

export {
  ADMIN_WHATSAPP_DISPLAY,
  ADMIN_WHATSAPP_NUMBER,
  ADMIN_WHATSAPP_WA_ID,
  normalizeWhatsAppDigits,
};

export interface DailyPushMessageInput {
  farmName: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  calc: IrrigationResult;
  et0: number;
  tempMax: number;
}

export interface MeterPhotoCheckinInput {
  farmName: string;
  meterId: string;
  registerM3: number;
  language: WorkerLanguage;
}

export interface BrokenValveSosInput {
  farmName: string;
  zone: string;
  language: WorkerLanguage;
}

export interface FormattedWhatsAppMessage {
  text: string;
  dir: "rtl" | "ltr";
  languageLabel: string;
}

const MODE_TRANSLATIONS: Record<WorkerLanguage, Record<IrrigationMode, string>> =
  {
    ur: {
      drip: "ڈرپ (Drip)",
      bubbler: "ببلر (Bubbler)",
      flood: "بیسن فلڈ (Flood)",
    },
    hi: {
      drip: "ड्रिप (Drip)",
      bubbler: "बब्लर (Bubbler)",
      flood: "फ्लड बेसिन (Flood)",
    },
    ar: {
      drip: "ري بالتنقيط",
      bubbler: "ري بالفقاعات",
      flood: "ري حوضي",
    },
    en: {
      drip: "Drip",
      bubbler: "Bubbler",
      flood: "Flood Basin",
    },
  };

/**
 * Builds a real `https://wa.me/<digits>?text=...` deep link for live WhatsApp testing.
 * Defaults to the configured Admin / Farm Operations WhatsApp Business number.
 */
export function buildWaMeLink(text: string, recipientPhone?: string): string {
  const waId = normalizeWhatsAppDigits(recipientPhone || ADMIN_WHATSAPP_NUMBER);
  return `https://wa.me/${waId}?text=${encodeURIComponent(text)}`;
}

export function formatDailyPushMessage({
  farmName,
  palmCount,
  mode,
  salinity,
  language,
  calc,
  et0,
  tempMax,
}: DailyPushMessageInput): FormattedWhatsAppMessage {
  const totalKl = (calc.totalDailyLitres / 1000).toFixed(1);
  const savedKl = (calc.dailySavedLitres / 1000).toFixed(1);
  const modeLabel = MODE_TRANSLATIONS[language][mode];
  const langMeta = WORKER_LANGUAGES[language];
  const deficitNoteEn = calc.peakSummerDeficitWarning
    ? "\n⚠️ Peak Summer Deficit Warning: ET0 demand exceeds 300 L/palm baseline."
    : "";

  if (language === "ur") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `السلام علیکم — *سجل مياه الظفرة (06:00)*\nمزرعہ: ${farmName}\nلیوا موسم: ET0 ${et0} mm · زیادہ سے زیادہ ${tempMax}°C\n\n*آج والو چلائیں: ${calc.runtimeMinutes} منٹ*\nفی کھجور: ${calc.grossLitresPerTree} لیٹر (${palmCount} درخت · ${modeLabel})\nکل پانی: ${totalKl} kL (${calc.peakSummerDeficitWarning ? "گرمی کا اضافی تقاضا > 300 L/درخت" : `بچت: ${savedKl} kL / ${calc.savingsPct}%`})\nنمکیات لیچنگ: LF ${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) · اگلا فلش: ${calc.nextFlushDate}\n\n• والو بند کرنے پر *1* لکھیں\n• جمعہ کو میٹر کی تصویر بھیجیں\n• ٹوٹا والو ہو تو تصویر یا *SOS* بھیجیں\nآپریشنز واٹس ایپ: ${ADMIN_WHATSAPP_DISPLAY}`,
    };
  }

  if (language === "hi") {
    return {
      dir: "ltr",
      languageLabel: langMeta.label,
      text: `नमस्ते — *Dhafra Water Ledger (06:00)*\nफार्म: ${farmName}\nलिवा मौसम: ET0 ${et0} mm · अधिकतम ${tempMax}°C\n\n*आज वाल्व चलाएं: ${calc.runtimeMinutes} मिनट*\nप्रति खजूर: ${calc.grossLitresPerTree} L (${palmCount} पेड़ · ${modeLabel})\nकुल पानी: ${totalKl} kL (${calc.peakSummerDeficitWarning ? "गर्मी की अधिक मांग > 300 L/पेड़" : `बचत: ${savedKl} kL / ${calc.savingsPct}%`})\nखारापन लीचिंग: LF ${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) · अगला फ्लश: ${calc.nextFlushDate}\n\n• वाल्व बंद होने पर *1* भेजें\n• शुक्रवार को मीटर की फोटो भेजें\n• टूटा वाल्व दिखे तो फोटो या *SOS* भेजें\nऑपरेशंस व्हाट्सएप: ${ADMIN_WHATSAPP_DISPLAY}`,
    };
  }

  if (language === "ar") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `السلام عليكم — *سجل مياه الظفرة (06:00 صباحاً)*\nالمزرعة: ${farmName}\nطقس ليوا: التبخر المرجعي ${et0} ملم · العظمى ${tempMax}°C\n\n*تشغيل المحبس اليوم: ${calc.runtimeMinutes} دقيقة*\nلكل نخلة: ${calc.grossLitresPerTree} لتر (${palmCount} نخلة · ${modeLabel})\nالإجمالي: ${totalKl} ألف لتر (${calc.peakSummerDeficitWarning ? "تحذير ذروة الصيف: الطلب يتجاوز 300 لتر/نخلة" : `توفير: ${savedKl} ألف لتر / ${calc.savingsPct}%`})\nغسيل الملوحة: LF ${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) · الغسيل القادم: ${calc.nextFlushDate}\n\n• أرسل *1* عند إغلاق المحبس\n• أرسل صورة العداد يوم الجمعة\n• عند كسر أي محبس أرسل صورة أو *SOS*\nعمليات سجل المياه: ${ADMIN_WHATSAPP_DISPLAY}`,
    };
  }

  const salinityWord =
    salinity === "high" ? "High" : salinity === "medium" ? "Medium" : "Low";

  return {
    dir: "ltr",
    languageLabel: langMeta.label,
    text: `*Dhafra Water Ledger — 06:00 Schedule*\nFarm: ${farmName}\nLiwa weather: ET0 ${et0} mm/d · Max ${tempMax}°C\n\n*Run main valve today: ${calc.runtimeMinutes} min*\nPer palm: ${calc.grossLitresPerTree} L (${palmCount} palms · ${modeLabel})\nTotal volume: ${totalKl} kL (${calc.peakSummerDeficitWarning ? "Exceeds 300 L/palm baseline" : `Saved: ${savedKl} kL / ${calc.savingsPct}% vs 300 L baseline`})${deficitNoteEn}\nSalinity (${salinityWord} ${calc.salinityConfig.ecRange}): LF ${calc.salinityConfig.leachingPct}% (1/(1-LF)) · Next flush: ${calc.nextFlushDate}\n\n• Reply *1* when valve closes\n• Send Friday borehole meter photo\n• Send broken valve photo or *SOS* for Liwa spare match\nFarm Ops WhatsApp: ${ADMIN_WHATSAPP_DISPLAY}`,
  };
}

export function formatMeterPhotoCheckinMessage({
  farmName,
  meterId,
  registerM3,
  language,
}: MeterPhotoCheckinInput): FormattedWhatsAppMessage {
  const langMeta = WORKER_LANGUAGES[language];
  const regLabel = registerM3.toFixed(1);

  if (language === "ur") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `*میٹر فوٹو چیک ان — سجل مياه الظفرة*\nمزرعہ: ${farmName}\nمیٹر آئی ڈی: ${meterId}\nرجسٹر ریڈنگ: ${regLabel} m³\nتصویر منسلک کریں تاکہ 30 دن کا واٹر لیجر اپڈیٹ ہو سکے۔`,
    };
  }

  if (language === "hi") {
    return {
      dir: "ltr",
      languageLabel: langMeta.label,
      text: `*मीटर फोटो चेक-इन — Dhafra Water Ledger*\nफार्म: ${farmName}\nमीटर आईडी: ${meterId}\nरजिस्टर रीडिंग: ${regLabel} m³\n30-दिन के वाटर लेजर को सत्यापित करने के लिए बोरहोल मीटर की फोटो भेजें।`,
    };
  }

  if (language === "ar") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `*توثيق قراءة العداد — سجل مياه الظفرة*\nالمزرعة: ${farmName}\nرقم العداد: ${meterId}\nالقراءة الحالية: ${regLabel} متر مكعب\nيرجى إرفاق صورة عداد البئر لتحديث سجل التوفير الشهري.`,
    };
  }

  return {
    dir: "ltr",
    languageLabel: langMeta.label,
    text: `*Friday Meter Photo Check-in — Dhafra Water Ledger*\nFarm: ${farmName}\nMeter ID: ${meterId}\nRegister reading: ${regLabel} m³\nAttaching borehole meter photo for weekly OCR verification.`,
  };
}

export function formatBrokenValveSosMessage({
  farmName,
  zone,
  language,
}: BrokenValveSosInput): FormattedWhatsAppMessage {
  const langMeta = WORKER_LANGUAGES[language];

  if (language === "ur") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `*SOS ٹوٹا ہوا والو الرٹ — سجل مياه الظفرة*\nمزرعہ: ${farmName}\nزون: ${zone}\nمسئلہ: 2 انچ PVC مین والو میں دراڑ اور پانی کا رساؤ۔\nبراہ کرم لیوا اسپیئر پارٹ اور قریبی مزرعہ بیک اپ بھیجیں۔`,
    };
  }

  if (language === "hi") {
    return {
      dir: "ltr",
      languageLabel: langMeta.label,
      text: `*SOS टूटा वाल्व अलर्ट — Dhafra Water Ledger*\nफार्म: ${farmName}\nज़ोन: ${zone}\nसमस्या: 2-इंच PVC मेन वाल्व टूट गया है और पानी लीक हो रहा है।\nकृपया लिवा स्पेयर पार्ट और पड़ोसी फार्म बैकअप भेजें।`,
    };
  }

  if (language === "ar") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `*بلاغ طارئ SOS — كسر محبس مياه*\nالمزرعة: ${farmName}\nالمنطقة: ${zone}\nالعطل: كسر في محبس PVC قياس 2 بوصة وتسرب مرتفع.\nنرجو إرسال قطعة الغيار من ليوا وتنسيق المزرعة المجاورة.`,
    };
  }

  return {
    dir: "ltr",
    languageLabel: langMeta.label,
    text: `*SOS Broken Valve Alert — Dhafra Water Ledger*\nFarm: ${farmName}\nZone: ${zone}\nIssue: Cracked 2" Schedule-80 PVC Ball Valve — high leak.\nRequesting immediate Liwa spare-part match (< 60 min) and neighbor backup.`,
  };
}
