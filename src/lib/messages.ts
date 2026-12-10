import {
  IrrigationMode,
  IrrigationResult,
  SalinityTier,
  WorkerLanguage,
  WORKER_LANGUAGES,
} from "./irrigation";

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

export interface FormattedWhatsAppMessage {
  text: string;
  dir: "rtl" | "ltr";
  languageLabel: string;
}

const MODE_TRANSLATIONS: Record<WorkerLanguage, Record<IrrigationMode, string>> = {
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

  if (language === "ur") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `السلام علیکم 🌴 *سجل مياه الظفرة — 6:00 AM*\n📍 ${farmName}\n🌡️ لیوا موسم: ET0 ${et0} mm · زیادہ سے زیادہ ${tempMax}°C\n\n⏱️ *آج والو چلائیں: ${calc.runtimeMinutes} منٹ*\n💧 فی کھجور: ${calc.grossLitresPerTree} لیٹر (${palmCount} درخت · ${modeLabel})\n📦 کل پانی: ${totalKl} kL (بچت: ${savedKl} kL / ${calc.savingsPct}%)\n🧂 نمکیات لیچنگ: +${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) · اگلا فلش: ${calc.salinityConfig.nextFlushDate}\n\n✅ والو بند کرنے پر *1* لکھیں\n📸 جمعہ کو میٹر کی تصویر بھیجیں\n🚨 ٹوٹا والو ہو تو تصویر یا *SOS* بھیجیں`,
    };
  }

  if (language === "hi") {
    return {
      dir: "ltr",
      languageLabel: langMeta.label,
      text: `नमस्ते 🌴 *Dhafra Water Ledger — 6:00 AM*\n📍 ${farmName}\n🌡️ लिवा मौसम: ET0 ${et0} mm · अधिकतम ${tempMax}°C\n\n⏱️ *आज वाल्व चलाएं: ${calc.runtimeMinutes} मिनट*\n💧 प्रति खजूर: ${calc.grossLitresPerTree} L (${palmCount} पेड़ · ${modeLabel})\n📦 कुल पानी: ${totalKl} kL (बचत: ${savedKl} kL / ${calc.savingsPct}%)\n🧂 खारापन लीचिंग: +${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) · अगला फ्लश: ${calc.salinityConfig.nextFlushDate}\n\n✅ वाल्व बंद होने पर *1* भेजें\n📸 शुक्रवार को मीटर की फोटो भेजें\n🚨 टूटा वाल्व दिखे तो फोटो या *SOS* भेजें`,
    };
  }

  if (language === "ar") {
    return {
      dir: "rtl",
      languageLabel: langMeta.label,
      text: `السلام عليكم 🌴 *سجل مياه الظفرة — 6:00 صباحاً*\n📍 ${farmName}\n🌡️ طقس ليوا: التبخر المرجعي ${et0} ملم · العظمى ${tempMax}°C\n\n⏱️ *تشغيل المحبس اليوم: ${calc.runtimeMinutes} دقيقة*\n💧 لكل نخلة: ${calc.grossLitresPerTree} لتر (${palmCount} نخلة · ${modeLabel})\n📦 الإجمالي: ${totalKl} ألف لتر (توفير: ${savedKl} ألف لتر / ${calc.savingsPct}%)\n🧂 غسيل الملوحة: +${calc.salinityConfig.leachingPct}% (${calc.salinityConfig.ecRange}) · الغسيل القادم: ${calc.salinityConfig.nextFlushDate}\n\n✅ أرسل *1* عند إغلاق المحبس\n📸 أرسل صورة العداد يوم الجمعة\n🚨 عند كسر أي محبس أرسل صورة أو *SOS*`,
    };
  }

  const salinityWord =
    salinity === "high" ? "High" : salinity === "medium" ? "Medium" : "Low";

  return {
    dir: "ltr",
    languageLabel: langMeta.label,
    text: `Good morning 🌴 *Dhafra Water Ledger — 6:00 AM*\n📍 ${farmName}\n🌡️ Liwa Weather: ET0 ${et0} mm/d · Max ${tempMax}°C\n\n⏱️ *Run main valve today: ${calc.runtimeMinutes} mins*\n💧 Per palm: ${calc.grossLitresPerTree} L (${palmCount} palms · ${modeLabel})\n📦 Total volume: ${totalKl} kL (Saved: ${savedKl} kL / ${calc.savingsPct}% vs 300 L baseline)\n🧂 Salinity (${salinityWord} ${calc.salinityConfig.ecRange}): +${calc.salinityConfig.leachingPct}% leaching · Next flush: ${calc.salinityConfig.nextFlushDate}\n\n✅ Reply *1* when valve is closed\n📸 Send Friday borehole meter photo\n🚨 Send broken valve photo or *SOS* for instant Liwa spare match`,
  };
}
