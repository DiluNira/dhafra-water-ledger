"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowLeft,
  Camera,
  ChevronDown,
  ExternalLink,
  Phone,
  RotateCcw,
} from "lucide-react";
import { EmblemChip } from "./EmblemUI";
import { PageTransition, SlidingTabPill } from "./MotionPrimitives";
import WhatsAppPanel from "./WhatsAppPanel";
import { useAppState } from "@/context/AppStateContext";
import {
  ADMIN_WHATSAPP_DISPLAY,
  ADMIN_WHATSAPP_NUMBER,
  ADMIN_WHATSAPP_WA_ID,
  normalizeWhatsAppDigits,
} from "@/lib/farms";
import { WORKER_LANGUAGES, WorkerLanguage } from "@/lib/irrigation";
import {
  buildWaMeLink,
  formatBrokenValveSosMessage,
  formatDailyPushMessage,
  formatMeterPhotoCheckinMessage,
} from "@/lib/messages";

const LANGUAGE_ORDER: WorkerLanguage[] = ["ar", "ur", "hi", "en"];

export default function WhatsAppPage() {
  const {
    weather,
    activeFarm,
    palmCount,
    mode,
    salinity,
    language,
    testWhatsAppNumber,
    setTestWhatsAppNumber,
    resetTestWhatsAppNumber,
    calc,
    chatMessages,
    updateParams,
    appendChatMessages,
    recordMeterOcr,
    triggerValveSos,
  } = useAppState();

  const activeDigits = normalizeWhatsAppDigits(testWhatsAppNumber);
  const isDefaultAdmin = activeDigits === ADMIN_WHATSAPP_WA_ID;
  const recipientLabel = isDefaultAdmin
    ? ADMIN_WHATSAPP_DISPLAY
    : testWhatsAppNumber.trim() || ADMIN_WHATSAPP_DISPLAY;

  const previewMsg = useMemo(
    () =>
      formatDailyPushMessage({
        farmName: activeFarm.name,
        palmCount,
        mode,
        salinity,
        language,
        calc,
        et0: weather.et0,
        tempMax: weather.tempMax,
      }),
    [
      activeFarm.name,
      palmCount,
      mode,
      salinity,
      language,
      calc,
      weather.et0,
      weather.tempMax,
    ]
  );

  const waLinks = useMemo(() => {
    const meterMsg = formatMeterPhotoCheckinMessage({
      farmName: activeFarm.name,
      meterId: activeFarm.meterId,
      registerM3: Number((activeFarm.baseRegisterM3 + 29.4).toFixed(1)),
      language,
    });
    const sosMsg = formatBrokenValveSosMessage({
      farmName: activeFarm.name,
      zone: "Zone B",
      language,
    });
    return {
      daily: buildWaMeLink(previewMsg.text, testWhatsAppNumber),
      meter: buildWaMeLink(meterMsg.text, testWhatsAppNumber),
      sos: buildWaMeLink(sosMsg.text, testWhatsAppNumber),
    };
  }, [
    activeFarm.name,
    activeFarm.meterId,
    activeFarm.baseRegisterM3,
    language,
    previewMsg.text,
    testWhatsAppNumber,
  ]);

  return (
    <PageTransition className="space-y-6">
      {/* Clean Page Header + Back Breadcrumb */}
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D6FA5] dark:text-[#2E93D6] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Today</span>
        </Link>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            WhatsApp
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            إعدادات واتساب
          </span>
        </div>
        <div className="pt-0.5">
          <EmblemChip variant="emerald">
            WhatsApp: demo mode (simulator)
          </EmblemChip>
        </div>
      </div>

      {/* Language + Phone Number Setup Card */}
      <section className="emblem-card p-5 sm:p-6 space-y-6">
        {/* Clean Language Buttons with SlidingTabPill */}
        <div className="space-y-3">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            1. Choose message language
          </p>
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1.5">
            {LANGUAGE_ORDER.map((langKey) => {
              const lang = WORKER_LANGUAGES[langKey];
              const active = language === langKey;
              return (
                <button
                  key={langKey}
                  type="button"
                  onClick={() => updateParams({ language: langKey })}
                  className={`relative flex min-h-[48px] items-center justify-center rounded-xl px-3 font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                    active
                      ? "text-[#F3F6F4]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {active && (
                    <SlidingTabPill
                      layoutId="whatsapp-lang-pill"
                      className="bg-[var(--primary)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.28)]"
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      lang.dir === "rtl" ? "font-arabic text-lg" : "text-base"
                    }`}
                  >
                    {lang.nativeLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Test WhatsApp Number */}
        <div className="space-y-2.5">
          <label
            htmlFor="whatsapp-test-number"
            className="text-base font-semibold text-[var(--ink-primary)] flex items-center gap-2"
          >
            <Phone className="w-4 h-4 text-[#1D6FA5] dark:text-[#2E93D6]" />
            <span>2. WhatsApp Number</span>
          </label>
          <div className="flex items-center gap-2.5">
            <input
              id="whatsapp-test-number"
              type="tel"
              value={testWhatsAppNumber}
              onChange={(e) => setTestWhatsAppNumber(e.target.value)}
              placeholder={ADMIN_WHATSAPP_DISPLAY}
              className="flex-1 min-w-0 min-h-[52px] rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-base sm:text-lg font-mono-tabular font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[#1D6FA5] dark:focus:border-[#2E93D6]"
            />
            {!isDefaultAdmin && (
              <button
                type="button"
                onClick={resetTestWhatsAppNumber}
                title={`Reset to ${ADMIN_WHATSAPP_DISPLAY}`}
                className="dwl-btn dwl-btn-secondary !min-h-[52px] !px-4 !text-sm shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <p className="text-sm text-[var(--ink-muted)] font-mono-tabular">
            Sending to: {recipientLabel} (Default: {ADMIN_WHATSAPP_NUMBER})
          </p>
        </div>
      </section>

      {/* Clean Message Preview + 3 Big Action Buttons */}
      <section className="emblem-card p-5 sm:p-6 space-y-5">
        <div className="space-y-2">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            Today&apos;s Message Preview ({previewMsg.languageLabel})
          </p>
          <div className="rounded-2xl border border-[var(--hairline-subtle)] bg-[#EFF3F0] dark:bg-[#0D1A15] p-4 sm:p-5">
            <p
              dir={previewMsg.dir}
              className={`text-base leading-relaxed whitespace-pre-line text-[var(--ink-primary)] ${
                previewMsg.dir === "rtl" ? "font-arabic" : ""
              }`}
            >
              {previewMsg.text}
            </p>
          </div>
        </div>

        {/* 3 Big Full-Width Action Buttons */}
        <div className="space-y-3">
          <a
            href={waLinks.daily}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[54px]"
          >
            <ExternalLink className="w-5 h-5 text-[#DEC298] shrink-0" />
            <span>Send Today&apos;s Schedule</span>
          </a>

          <a
            href={waLinks.meter}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-water dwl-btn-lg w-full !min-h-[54px]"
          >
            <Camera className="w-5 h-5 text-[#DEC298] shrink-0" />
            <span>Send Meter Photo Check-in</span>
          </a>

          <a
            href={waLinks.sos}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-sos dwl-btn-lg w-full !min-h-[54px]"
          >
            <AlertOctagon className="w-5 h-5 shrink-0" />
            <span>Send Broken Valve SOS</span>
          </a>
        </div>
      </section>

      {/* Interactive WhatsApp Webhook Simulator */}
      <details open className="emblem-card overflow-hidden group">
        <summary className="list-none cursor-pointer p-5 flex items-center justify-between gap-3 text-sm sm:text-base font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] select-none">
          <span>Interactive Webhook Simulator (AR / UR / HI / EN)</span>
          <ChevronDown className="w-5 h-5 text-[var(--ink-muted)] transition-transform group-open:rotate-180 shrink-0" />
        </summary>
        <div className="px-4 sm:px-5 pb-5 space-y-4 border-t border-[var(--hairline-subtle)] pt-4">
          <p className="text-xs font-mono-tabular text-[var(--ink-muted)]">
            Endpoint: POST /api/whatsapp/webhook · Target: wa.me/{activeDigits}
          </p>
          <WhatsAppPanel
            farmName={activeFarm.name}
            workerName={activeFarm.workerName}
            workerPhone={activeFarm.workerPhone}
            meterId={activeFarm.meterId}
            baseRegisterM3={activeFarm.baseRegisterM3}
            palmCount={palmCount}
            mode={mode}
            salinity={salinity}
            language={language}
            weather={weather}
            messages={chatMessages}
            testWhatsAppNumber={testWhatsAppNumber}
            onChangeTestWhatsAppNumber={setTestWhatsAppNumber}
            onResetTestWhatsAppNumber={resetTestWhatsAppNumber}
            onChangeLanguage={(lang) => updateParams({ language: lang })}
            onAppendMessages={appendChatMessages}
            onMeterOcrVerified={recordMeterOcr}
            onTriggerSos={triggerValveSos}
          />
        </div>
      </details>
    </PageTransition>
  );
}
