"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  Wrench,
} from "lucide-react";
import {
  ADMIN_WHATSAPP_DISPLAY,
  ADMIN_WHATSAPP_NUMBER,
  ADMIN_WHATSAPP_WA_ID,
  ChatMessage,
  LIWA_SPARE_MATCH,
  SparePartMatch,
  normalizeWhatsAppDigits,
} from "@/lib/farms";
import {
  IrrigationMode,
  SalinityTier,
  WORKER_LANGUAGES,
  WorkerLanguage,
  calculateIrrigation,
} from "@/lib/irrigation";
import {
  buildWaMeLink,
  formatBrokenValveSosMessage,
  formatDailyPushMessage,
  formatMeterPhotoCheckinMessage,
  parseWhatsAppBoldSegments,
} from "@/lib/messages";
import { WeatherData } from "@/lib/weather";

interface WhatsAppPanelProps {
  farmName: string;
  workerName: string;
  workerPhone: string;
  meterId: string;
  baseRegisterM3: number;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  weather: WeatherData;
  messages: ChatMessage[];
  testWhatsAppNumber: string;
  onChangeTestWhatsAppNumber: (phone: string) => void;
  onResetTestWhatsAppNumber: () => void;
  onChangeLanguage: (lang: WorkerLanguage) => void;
  onAppendMessages: (newMsgs: ChatMessage[]) => void;
  onMeterOcrVerified: (params: {
    registerM3: number;
    pumpedLitresToday: number;
    savedLitresToday: number;
    source: "WhatsApp Photo";
  }) => void;
  onTriggerSos: (options?: {
    zone?: string;
    issue?: string;
    match?: SparePartMatch;
  }) => void;
}

const TYPING_DELAY_MS = 450;

function nowTimeLabel() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export default function WhatsAppPanel({
  farmName,
  workerName,
  workerPhone,
  meterId,
  baseRegisterM3,
  palmCount,
  mode,
  salinity,
  language,
  weather,
  messages,
  testWhatsAppNumber,
  onChangeTestWhatsAppNumber,
  onResetTestWhatsAppNumber,
  onChangeLanguage,
  onAppendMessages,
  onMeterOcrVerified,
  onTriggerSos,
}: WhatsAppPanelProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [composerText, setComposerText] = useState("");
  const [endpointMode, setEndpointMode] = useState<"live" | "offline-sim">(
    "live"
  );
  const streamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = streamRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length, isTyping]);

  const liveCalc = useMemo(
    () =>
      calculateIrrigation({
        et0: weather.et0,
        palmCount,
        mode,
        salinity,
      }),
    [weather.et0, palmCount, mode, salinity]
  );

  const activeRecipientDigits = normalizeWhatsAppDigits(testWhatsAppNumber);
  const isDefaultAdminRecipient = activeRecipientDigits === ADMIN_WHATSAPP_WA_ID;
  const recipientDisplayLabel = isDefaultAdminRecipient
    ? ADMIN_WHATSAPP_DISPLAY
    : testWhatsAppNumber.trim() || ADMIN_WHATSAPP_DISPLAY;

  const waLinks = useMemo(() => {
    const dailyMsg = formatDailyPushMessage({
      farmName,
      palmCount,
      mode,
      salinity,
      language,
      calc: liveCalc,
      et0: weather.et0,
      tempMax: weather.tempMax,
    });
    const meterMsg = formatMeterPhotoCheckinMessage({
      farmName,
      meterId,
      registerM3: Number((baseRegisterM3 + 29.4).toFixed(1)),
      language,
    });
    const sosMsg = formatBrokenValveSosMessage({
      farmName,
      zone: 'Zone B — 2" PVC Sub-Main',
      language,
    });

    return {
      daily: buildWaMeLink(dailyMsg.text, testWhatsAppNumber),
      meter: buildWaMeLink(meterMsg.text, testWhatsAppNumber),
      sos: buildWaMeLink(sosMsg.text, testWhatsAppNumber),
    };
  }, [
    farmName,
    palmCount,
    mode,
    salinity,
    language,
    liveCalc,
    weather.et0,
    weather.tempMax,
    meterId,
    baseRegisterM3,
    testWhatsAppNumber,
  ]);

  /**
   * Calls `/api/whatsapp/webhook` and falls back gracefully to deterministic
   * client-side FAO-56 formatting when running offline or on static preview.
   */
  const callWebhookOrFallback = useCallback(
    async (payload: {
      text: string;
      type: "text" | "image";
      language?: WorkerLanguage;
      registerM3?: number;
    }): Promise<{
      replyText: string;
      dir: "rtl" | "ltr";
      intent: "sos" | "ocr" | "runtime";
      calculation: {
        totalDailyLitres: number;
        baselineDailyLitres: number;
        grossLitresPerTree: number;
        runtimeMinutes: number;
      };
    }> => {
      const activeLang = payload.language ?? language;
      try {
        const res = await fetch("/api/whatsapp/webhook", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: testWhatsAppNumber || workerPhone || ADMIN_WHATSAPP_NUMBER,
            farmName,
            palmCount,
            mode,
            salinity,
            language: activeLang,
            ...payload,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json && typeof json.replyText === "string") {
            setEndpointMode("live");
            return json;
          }
        }
      } catch {
        // Fallback below
      }

      setEndpointMode("offline-sim");
      const calc = calculateIrrigation({
        et0: weather.et0,
        palmCount,
        mode,
        salinity,
      });
      const lower = payload.text.toLowerCase();
      const isSos =
        lower.includes("sos") ||
        lower.includes("valve") ||
        lower.includes("broken") ||
        lower.includes("leak");
      const isOcr =
        payload.type === "image" ||
        lower.includes("ocr") ||
        lower.includes("meter");

      if (isSos) {
        return {
          intent: "sos",
          dir: "ltr",
          calculation: calc,
          replyText: `*SOS alert logged — broken valve*\nFarm: ${farmName}\n\nNearest spare match (< 60 min):\n• ${LIWA_SPARE_MATCH.supplierName} (${LIWA_SPARE_MATCH.distanceLabel} · ETA ${LIWA_SPARE_MATCH.etaMinutes} min)\n• Part: ${LIWA_SPARE_MATCH.partName} (AED ${LIWA_SPARE_MATCH.priceAed})\n• Neighbor backup: ${LIWA_SPARE_MATCH.neighborBackup}\n\nOwner dashboard notified (${ADMIN_WHATSAPP_DISPLAY}). Shut Zone B sub-valve until repair.`,
        };
      }

      if (isOcr) {
        const reg = payload.registerM3 ?? baseRegisterM3;
        return {
          intent: "ocr",
          dir: "ltr",
          calculation: calc,
          replyText: `*Friday meter OCR (simulated)*\nBorehole register: ${reg.toFixed(1)} m³ (simulated reading)\nExtracted daily flow: ${calc.totalDailyLitres.toLocaleString()} L (${calc.grossLitresPerTree} L/palm)\nSimulated savings today: +${calc.dailySavedLitres.toLocaleString()} L vs 300 L baseline.\n\nOwner ledger updated (${ADMIN_WHATSAPP_DISPLAY}).`,
        };
      }

      const formatted = formatDailyPushMessage({
        farmName,
        palmCount,
        mode,
        salinity,
        language: activeLang,
        calc,
        et0: weather.et0,
        tempMax: weather.tempMax,
      });

      return {
        intent: "runtime",
        dir: formatted.dir,
        calculation: calc,
        replyText: formatted.text,
      };
    },
    [
      testWhatsAppNumber,
      workerPhone,
      farmName,
      palmCount,
      mode,
      salinity,
      language,
      weather.et0,
      weather.tempMax,
      baseRegisterM3,
    ]
  );

  const handleSendDailyPush = useCallback(async () => {
    if (busyAction !== null) return;
    setBusyAction("push");
    setIsTyping(true);

    const [data] = await Promise.all([
      callWebhookOrFallback({
        text: "6:00 AM daily push",
        type: "text",
        language,
      }),
      waitMs(TYPING_DELAY_MS),
    ]);

    setIsTyping(false);
    onAppendMessages([
      {
        id: `msg-${Date.now()}-push`,
        sender: "assistant",
        senderLabel: `Dhafra Water Ledger (${WORKER_LANGUAGES[language].label})`,
        timestamp: nowTimeLabel(),
        dir: data.dir,
        text: data.replyText,
      },
    ]);
    setBusyAction(null);
  }, [busyAction, language, callWebhookOrFallback, onAppendMessages]);

  const handleSimulateMeterOcr = useCallback(async () => {
    if (busyAction !== null) return;
    setBusyAction("ocr");
    const timeLabel = nowTimeLabel();
    const nextReg = Number((baseRegisterM3 + 29.4).toFixed(1));
    const expectedFlow = liveCalc.totalDailyLitres;

    onAppendMessages([
      {
        id: `msg-${Date.now()}-ocr-in`,
        sender: "worker",
        senderLabel: workerName,
        timestamp: timeLabel,
        dir: "ltr",
        text: `Friday borehole meter photo uploaded (${meterId})`,
        attachment: {
          type: "meter_ocr",
          title: `Borehole meter ${meterId}`,
          subtitle: `${nextReg.toFixed(1)} m³ · Flow: ${expectedFlow.toLocaleString()} L`,
          badge: "OCR simulated",
        },
      },
    ]);

    setIsTyping(true);
    const [data] = await Promise.all([
      callWebhookOrFallback({
        text: "Friday borehole meter photo OCR",
        type: "image",
        registerM3: nextReg,
      }),
      waitMs(TYPING_DELAY_MS),
    ]);

    const pumped = data.calculation.totalDailyLitres;
    const saved = Math.max(0, data.calculation.baselineDailyLitres - pumped);

    setIsTyping(false);
    onAppendMessages([
      {
        id: `msg-${Date.now()}-ocr-out`,
        sender: "assistant",
        senderLabel: `Dhafra Water Ledger (${ADMIN_WHATSAPP_DISPLAY})`,
        timestamp: nowTimeLabel(),
        dir: "ltr",
        text: data.replyText,
      },
    ]);

    onMeterOcrVerified({
      registerM3: nextReg,
      pumpedLitresToday: pumped,
      savedLitresToday: saved,
      source: "WhatsApp Photo",
    });
    setBusyAction(null);
  }, [
    busyAction,
    baseRegisterM3,
    liveCalc.totalDailyLitres,
    callWebhookOrFallback,
    meterId,
    workerName,
    onAppendMessages,
    onMeterOcrVerified,
  ]);

  const handleTriggerSos = useCallback(async () => {
    if (busyAction !== null) return;
    setBusyAction("sos");
    const timeLabel = nowTimeLabel();

    onAppendMessages([
      {
        id: `msg-${Date.now()}-sos-in`,
        sender: "worker",
        senderLabel: workerName,
        timestamp: timeLabel,
        dir: "ltr",
        text: "SOS — Zone B 2-inch PVC main valve cracked and leaking",
        attachment: {
          type: "broken_valve",
          title: 'Zone B · 2" PVC valve fracture',
          subtitle: "Urgent hydraulic leak photo flagged",
          badge: "SOS logged",
        },
      },
    ]);

    setIsTyping(true);
    const [data] = await Promise.all([
      callWebhookOrFallback({
        text: "SOS broken 2-inch PVC valve Zone B",
        type: "text",
      }),
      waitMs(TYPING_DELAY_MS),
    ]);

    setIsTyping(false);
    onAppendMessages([
      {
        id: `msg-${Date.now()}-sos-out`,
        sender: "assistant",
        senderLabel: `Dhafra Water Ledger (${ADMIN_WHATSAPP_DISPLAY})`,
        timestamp: nowTimeLabel(),
        dir: "ltr",
        text: data.replyText,
        spareMatch: LIWA_SPARE_MATCH,
      },
    ]);
    onTriggerSos({
      zone: "Zone B Mainline",
      issue: 'Cracked 2" Schedule-80 PVC Ball Valve — photo SOS',
      match: LIWA_SPARE_MATCH,
    });
    setBusyAction(null);
  }, [
    busyAction,
    callWebhookOrFallback,
    workerName,
    onAppendMessages,
    onTriggerSos,
  ]);

  async function handleSendCustomMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = composerText.trim();
    if (!trimmed || busyAction) return;

    setBusyAction("chat");
    setComposerText("");
    const timeLabel = nowTimeLabel();

    const workerMsg: ChatMessage = {
      id: `msg-${Date.now()}-custom-in`,
      sender: "worker",
      senderLabel: workerName,
      timestamp: timeLabel,
      dir: "ltr",
      text: trimmed,
    };

    onAppendMessages([workerMsg]);
    setIsTyping(true);

    const [data] = await Promise.all([
      callWebhookOrFallback({ text: trimmed, type: "text" }),
      waitMs(TYPING_DELAY_MS),
    ]);

    setIsTyping(false);
    const replyMsg: ChatMessage = {
      id: `msg-${Date.now()}-custom-out`,
      sender: "assistant",
      senderLabel: `Dhafra Water Ledger (${ADMIN_WHATSAPP_DISPLAY})`,
      timestamp: nowTimeLabel(),
      dir: data.dir,
      text: data.replyText,
      spareMatch: data.intent === "sos" ? LIWA_SPARE_MATCH : undefined,
    };

    onAppendMessages([replyMsg]);

    if (data.intent === "sos") {
      onTriggerSos({
        zone: "Field Reported Zone",
        issue: trimmed,
        match: LIWA_SPARE_MATCH,
      });
    } else if (data.intent === "ocr") {
      const pumped = data.calculation.totalDailyLitres;
      onMeterOcrVerified({
        registerM3: Number((baseRegisterM3 + 29.4).toFixed(1)),
        pumpedLitresToday: pumped,
        savedLitresToday: Math.max(
          0,
          data.calculation.baselineDailyLitres - pumped
        ),
        source: "WhatsApp Photo",
      });
    }
    setBusyAction(null);
  }

  return (
    <section className="emblem-card flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--hairline)] bg-[#14362B] dark:bg-[#184A3B] text-[#F3F6F4]">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#DEC298]/35 flex items-center justify-center shrink-0">
              <MessageSquare
                className="w-4 h-4 text-[#DEC298]"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold leading-tight truncate">
                WhatsApp Business Operations &amp; Simulator
              </h2>
              <p className="text-[11px] text-[#C8D8D1] font-mono-tabular truncate mt-0.5">
                Admin Ops: {ADMIN_WHATSAPP_DISPLAY} · Worker: {workerName}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-md bg-black/25 border border-[#DEC298]/30 px-2.5 py-1 text-[11px] font-mono-tabular text-[#DEC298] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
            {endpointMode === "live" ? "/api/whatsapp/webhook" : "Client fallback"}
          </span>
        </div>
      </div>

      {/* Live WhatsApp Deep-Link Dispatch Bar + Editable Test / Recipient Number */}
      <div className="p-3.5 sm:p-4 bg-[var(--surface)] border-b border-[var(--hairline)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div className="space-y-1 flex-1 min-w-0">
            <label
              htmlFor="whatsapp-recipient-input"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#14362B] dark:text-[#DEC298] flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-[#1D6FA5] dark:text-[#2E93D6]" />
              Test / Recipient Number (Live wa.me)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="whatsapp-recipient-input"
                type="tel"
                value={testWhatsAppNumber}
                onChange={(e) => onChangeTestWhatsAppNumber(e.target.value)}
                placeholder={ADMIN_WHATSAPP_NUMBER}
                className="flex-1 min-w-0 min-h-[38px] text-xs font-mono-tabular font-semibold rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[#1D6FA5] dark:focus:border-[#2E93D6]"
              />
              {!isDefaultAdminRecipient && (
                <button
                  type="button"
                  onClick={onResetTestWhatsAppNumber}
                  title={`Reset to Admin (${ADMIN_WHATSAPP_DISPLAY})`}
                  className="dwl-btn dwl-btn-ghost dwl-btn-sm shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-[var(--ink-muted)] font-mono-tabular shrink-0">
            wa.me/{activeRecipientDigits}
          </p>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
            Send via Live WhatsApp ({recipientDisplayLabel}) —{" "}
            {WORKER_LANGUAGES[language].label}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <a
              href={waLinks.daily}
              target="_blank"
              rel="noopener noreferrer"
              className="dwl-btn dwl-btn-primary"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#DEC298] shrink-0" />
              <span className="truncate">Daily Schedule</span>
            </a>

            <a
              href={waLinks.meter}
              target="_blank"
              rel="noopener noreferrer"
              className="dwl-btn dwl-btn-water"
            >
              <Camera className="w-3.5 h-3.5 text-[#DEC298] shrink-0" />
              <span className="truncate">Meter Photo Check-in</span>
            </a>

            <a
              href={waLinks.sos}
              target="_blank"
              rel="noopener noreferrer"
              className="dwl-btn dwl-btn-sos"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Broken Valve SOS</span>
            </a>
          </div>
        </div>
      </div>

      {/* Language Switcher + Simulated Webhook Controls */}
      <div className="p-3.5 sm:p-4 bg-[var(--surface-subtle)] border-b border-[var(--hairline-subtle)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            Worker language
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(WORKER_LANGUAGES) as WorkerLanguage[]).map((key) => {
              const lang = WORKER_LANGUAGES[key];
              const active = language === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-active={active ? "true" : undefined}
                  onClick={() => onChangeLanguage(key)}
                  className="dwl-btn dwl-btn-ghost dwl-btn-sm"
                >
                  {lang.label} ({lang.nativeLabel})
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-[var(--ink-muted)] block">
            Simulated Webhook Mode (Instant In-App Test)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSendDailyPush()}
              className="dwl-btn dwl-btn-secondary"
            >
              {busyAction === "push" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#14362B] dark:text-[#DEC298]" />
              )}
              <span>Simulate 06:00 Push</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSimulateMeterOcr()}
              className="dwl-btn dwl-btn-secondary"
            >
              {busyAction === "ocr" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D6FA5] dark:text-[#2E93D6]" />
              ) : (
                <Camera className="w-3.5 h-3.5 text-[#1D6FA5] dark:text-[#2E93D6]" />
              )}
              <span>Simulate Meter Photo</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleTriggerSos()}
              className="dwl-btn dwl-btn-secondary"
            >
              {busyAction === "sos" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C2410C] dark:text-[#F97316]" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#F97316]" />
              )}
              <span>Simulate Valve SOS</span>
            </button>
          </div>
        </div>
      </div>

      {/* Chat Stream with Spring Message Entrance & 3-Dot Typing Indicator */}
      <div
        ref={streamRef}
        className="flex-1 min-h-[320px] max-h-[460px] overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-[#EFF3F0] dark:bg-[#0D1A15]"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isAssistant = msg.sender === "assistant";
            const odometerDigits = ["0", "4", "9", "2", "1"];

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 28 }}
                className={`flex flex-col ${
                  isAssistant ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 border ${
                    isAssistant
                      ? "bg-[#E6F1F8] dark:bg-[#162F38] border-[#1D6FA5]/25 dark:border-[#2E93D6]/35 text-[var(--ink-primary)] rounded-tr-xs"
                      : "bg-[var(--surface)] border-[var(--hairline)] text-[var(--ink-primary)] rounded-tl-xs"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-[11px] font-semibold text-[#14362B] dark:text-[#DEC298]">
                      {msg.senderLabel}
                    </span>
                    <span className="text-[10px] text-[var(--ink-muted)] flex items-center gap-1 font-mono-tabular">
                      {msg.timestamp}
                      {isAssistant && (
                        <CheckCheck className="w-3.5 h-3.5 text-[#1D6FA5] dark:text-[#2E93D6]" />
                      )}
                    </span>
                  </div>

                  {msg.attachment?.type === "meter_ocr" && (
                    <div className="my-2 rounded-xl bg-[#0B1512] text-[#F3F6F4] p-3 border border-[#DEC298]/30 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono-tabular text-[#DEC298]">
                          {msg.attachment.title}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#34D399] font-mono-tabular">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                          {msg.attachment.badge}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 font-mono-tabular">
                        {odometerDigits.map((digit, idx) => (
                          <span
                            key={idx}
                            className="w-6 h-7 rounded-sm bg-[#162922] border border-[#DEC298]/25 flex items-center justify-center text-sm font-medium text-white"
                          >
                            {digit}
                          </span>
                        ))}
                        <span className="text-[#82978D] px-0.5">.</span>
                        <span className="w-6 h-7 rounded-sm bg-[#1D6FA5] border border-white/20 flex items-center justify-center text-sm font-medium text-white">
                          8
                        </span>
                        <span className="text-xs text-[#82978D] ml-1">m³</span>
                      </div>
                      <p className="text-[11px] font-mono-tabular text-[#B6C7BF]">
                        {msg.attachment.subtitle}
                      </p>
                    </div>
                  )}

                  {msg.attachment?.type === "broken_valve" && (
                    <div className="my-2 rounded-xl bg-[#FFF7ED] dark:bg-[#2A150B] border border-[#C2410C]/35 dark:border-[#F97316]/45 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#C2410C] dark:text-[#F97316]">
                          {msg.attachment.title}
                        </span>
                        <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-sm bg-[#C2410C]/15 dark:bg-[#F97316]/25 text-[#C2410C] dark:text-[#FDBA74]">
                          {msg.attachment.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9A3412] dark:text-[#FDBA74]">
                        {msg.attachment.subtitle}
                      </p>
                    </div>
                  )}

                  <p
                    dir={msg.dir}
                    className={`text-xs leading-relaxed whitespace-pre-line text-[var(--ink-primary)] ${
                      msg.dir === "rtl" ? "font-arabic" : ""
                    }`}
                  >
                    {parseWhatsAppBoldSegments(msg.text).map((seg, idx) =>
                      seg.bold ? (
                        <strong key={idx} className="font-semibold">
                          {seg.text}
                        </strong>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      )
                    )}
                  </p>

                  {msg.spareMatch && (
                    <div className="mt-2.5 rounded-xl bg-[var(--surface)] border border-[#C4A47C]/50 dark:border-[#DEC298]/40 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#C2410C] dark:text-[#F97316] flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5" />
                          Liwa spare match (&lt; 60 min)
                        </span>
                        <span className="text-[11px] font-mono-tabular bg-[#C4A47C]/20 dark:bg-[#DEC298]/20 text-[#7A5B34] dark:text-[#DEC298] px-2 py-0.5 rounded-sm">
                          ETA {msg.spareMatch.etaMinutes} min
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[var(--ink-primary)]">
                        {msg.spareMatch.supplierName} (
                        {msg.spareMatch.distanceLabel})
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                        {msg.spareMatch.partName} · AED{" "}
                        {msg.spareMatch.priceAed}
                      </p>
                      <p className="text-[11px] text-[#1D6FA5] dark:text-[#2E93D6] flex items-center gap-1.5 pt-0.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {msg.spareMatch.neighborBackup}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}

          {isTyping && (
            <motion.div
              key="typing-indicator"
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              aria-live="polite"
              aria-label="Dhafra Water Ledger is typing"
              className="flex flex-col items-end"
            >
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tr-xs border border-[#1D6FA5]/25 bg-[#E6F1F8] px-3.5 py-2.5 dark:border-[#2E93D6]/35 dark:bg-[#162F38]">
                <span className="text-[11px] font-semibold text-[#14362B] dark:text-[#DEC298]">
                  Dhafra Water Ledger
                </span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-1.5 w-1.5 rounded-full bg-[#1D6FA5] dark:bg-[#2E93D6]"
                      animate={{ y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
                      transition={{
                        duration: 0.6,
                        repeat: Infinity,
                        delay: dot * 0.12,
                        ease: "easeInOut",
                      }}
                    />
                  ))}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Message Composer */}
      <form
        onSubmit={handleSendCustomMessage}
        className="p-3 bg-[var(--surface)] border-t border-[var(--hairline-subtle)] flex items-center gap-2"
      >
        <input
          type="text"
          value={composerText}
          onChange={(e) => setComposerText(e.target.value)}
          placeholder='Send message ("runtime", "meter", "SOS valve")'
          className="flex-1 min-w-0 min-h-[40px] text-xs rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[#1D6FA5] dark:focus:border-[#2E93D6]"
        />
        <button
          type="submit"
          disabled={busyAction !== null || composerText.trim().length === 0}
          className="dwl-btn dwl-btn-primary shrink-0"
        >
          <Send className="w-3.5 h-3.5 text-[#DEC298]" />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
}
