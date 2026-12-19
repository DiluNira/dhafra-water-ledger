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

export interface WhatsAppTextSegment {
  text: string;
  bold: boolean;
}

/**
 * Parses WhatsApp `*bold*` spans into structured segments so UI previews
 * render semantic `<strong>` elements with zero raw asterisks on screen,
 * while raw `wa.me` deep links preserve native WhatsApp formatting.
 */
export function parseWhatsAppBoldSegments(
  text: string
): WhatsAppTextSegment[] {
  const segments: WhatsAppTextSegment[] = [];
  const regex = /\*([^*\n]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false });
  }

  return segments;
}

const MODE_TRANSLATIONS: Record<WorkerLanguage, Record<IrrigationMode, string>> =
  {
    ur: {
      drip: "ڈرپ",
      bubbler: "ببلر",
      flood: "فلڈ",
      hose: "پائپ (Hose)",
    },
    hi: {
      drip: "ड्रिप",
      bubbler: "बब्लर",
      flood: "फ्लड",
      hose: "होज़ (Hose)",
    },
    ar: {
      drip: "ري بالتنقيط",
      bubbler: "ري بالفقاعات",
      flood: "ري حوضي",
      hose: "خرطوم مياه",
    },
    en: {
      drip: "Drip",
      bubbler: "Bubbler",
      flood: "Flood Basin",
      hose: "Garden Hose",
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

/**
 * Ultra-scannable 3-line 06:00 AM worker field instruction in Urdu, Hindi, Arabic, or English.
 * Preserves `*bold*` markers for WhatsApp deep links; UI previews render them as `<strong>`.
 */
export function formatDailyPushMessage({
  farmName,
  mode,
  language,
  calc,
}: DailyPushMessageInput): FormattedWhatsAppMessage {
  const modeLabel = MODE_TRANSLATIONS[language][mode];
  const langMeta = WORKER_LANGUAGES[language];

  if (language === "ur") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `*والو چلائیں: ${calc.runtimeMinutes} منٹ* (${farmName} · ${modeLabel})\nوالو بند کرنے پر *1* لکھیں · اگلا نمکیات فلش: ${calc.nextFlushDate}\n*جمعہ:* میٹر کی تصویر بھیجیں · *لیک:* تصویر یا *SOS* بھیجیں`,
    };
  }

  if (language === "hi") {
    return {
      dir: "ltr",
      languageLabel: langMeta.label,
      text: `*वाल्व चलाएं: ${calc.runtimeMinutes} मिनट* (${farmName} · ${modeLabel})\nवाल्व बंद करने पर *1* भेजें · अगला सॉल्ट फ्लश: ${calc.nextFlushDate}\n*शुक्रवार:* मीटर की फोटो भेजें · *लीक:* फोटो या *SOS* भेजें`,
    };
  }

  if (language === "ar") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `*تشغيل المحبس: ${calc.runtimeMinutes} دقيقة* (${farmName} · ${modeLabel})\nأرسل *1* عند إغلاق المحبس · الغسيل القادم: ${calc.nextFlushDate}\n*الجمعة:* أرسل صورة العداد · *تسرب:* أرسل صورة أو *SOS*`,
    };
  }

  return {
    dir: "ltr",
    languageLabel: langMeta.label,
    text: `*Run Valve: ${calc.runtimeMinutes} min* (${farmName} · ${modeLabel})\nReply *1* when valve is closed · Next flush: ${calc.nextFlushDate}\n*Friday:* send meter photo · *Leak:* send photo or *SOS*`,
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
