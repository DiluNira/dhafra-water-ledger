"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Wrench,
} from "lucide-react";
import { ChatMessage, LIWA_SPARE_MATCH, SparePartMatch } from "@/lib/farms";
import { IrrigationMode, SalinityTier, WorkerLanguage } from "@/lib/irrigation";

export interface WhatsAppSimulatorHandle {
  push: () => void;
  ocr: () => void;
  sos: () => void;
}

interface WhatsAppPanelProps {
  farmName: string;
  workerName: string;
  workerPhone: string;
  meterId: string;
  palmCount: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  messages: ChatMessage[];
  onAppendMessages: (newMsgs: ChatMessage[]) => void;
  onMeterOcrVerified: (pumpedLitresToday: number, savedLitresToday: number) => void;
  onTriggerSos: (match: SparePartMatch) => void;
  actionRef?: React.RefObject<WhatsAppSimulatorHandle | null>;
}

function nowTimeLabel() {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function WhatsAppPanel({
  farmName,
  workerName,
  workerPhone,
  meterId,
  palmCount,
  mode,
  salinity,
  language,
  messages,
  onAppendMessages,
  onMeterOcrVerified,
  onTriggerSos,
  actionRef,
}: WhatsAppPanelProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [composerText, setComposerText] = useState("");
  const streamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = streamRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length]);

  const callWebhook = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{
      replyText: string;
      dir: "rtl" | "ltr";
      calculation: {
        totalDailyLitres: number;
        baselineDailyLitres: number;
        grossLitresPerTree: number;
        runtimeMinutes: number;
      };
    } | null> => {
      try {
        const res = await fetch("/api/whatsapp/webhook", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: workerPhone,
            farmName,
            palmCount,
            mode,
            salinity,
            language,
            ...payload,
          }),
        });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    },
    [workerPhone, farmName, palmCount, mode, salinity, language]
  );

  const handleSendDailyPush = useCallback(async () => {
    if (busyAction !== null) return;
    setBusyAction("push");
    const pushLanguage: WorkerLanguage =
      language === "ur" || language === "ar" ? language : "ur";

    const data = await callWebhook({
      text: "6:00 AM daily push",
      type: "text",
      language: pushLanguage,
    });

    if (data) {
      onAppendMessages([
        {
          id: `msg-${Date.now()}-push`,
          sender: "assistant",
          senderLabel: "Dhafra Water Ledger (06:00)",
          timestamp: nowTimeLabel(),
          dir: data.dir,
          text: data.replyText,
        },
      ]);
    }
    setBusyAction(null);
  }, [busyAction, language, callWebhook, onAppendMessages]);

  const handleSimulateMeterOcr = useCallback(async () => {
    if (busyAction !== null) return;
    setBusyAction("ocr");
    const timeLabel = nowTimeLabel();
    const data = await callWebhook({
      text: "Friday borehole meter photo OCR",
      type: "image",
    });

    if (data) {
      const pumped = data.calculation.totalDailyLitres;
      const saved = Math.max(
        0,
        data.calculation.baselineDailyLitres - pumped
      );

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
            subtitle: `04,892.4 m³ · Flow: ${pumped.toLocaleString()} L`,
            badge: "OCR 99.1% verified",
          },
        },
        {
          id: `msg-${Date.now()}-ocr-out`,
          sender: "assistant",
          senderLabel: "Dhafra Water Ledger",
          timestamp: timeLabel,
          dir: "ltr",
          text: data.replyText,
        },
      ]);

      onMeterOcrVerified(pumped, saved);
    }
    setBusyAction(null);
  }, [busyAction, callWebhook, meterId, workerName, onAppendMessages, onMeterOcrVerified]);

  const handleTriggerSos = useCallback(async () => {
    if (busyAction !== null) return;
    setBusyAction("sos");
    const timeLabel = nowTimeLabel();
    const data = await callWebhook({
      text: "SOS broken 2-inch PVC valve Zone B",
      type: "text",
    });

    if (data) {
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
            title: 'Zone B · 2" PVC valve crack',
            subtitle: "Flagged as urgent hydraulic leak",
            badge: "SOS logged",
          },
        },
        {
          id: `msg-${Date.now()}-sos-out`,
          sender: "assistant",
          senderLabel: "Dhafra Water Ledger",
          timestamp: timeLabel,
          dir: "ltr",
          text: data.replyText,
          spareMatch: LIWA_SPARE_MATCH,
        },
      ]);
      onTriggerSos(LIWA_SPARE_MATCH);
    }
    setBusyAction(null);
  }, [busyAction, callWebhook, workerName, onAppendMessages, onTriggerSos]);

  useEffect(() => {
    if (!actionRef) return;
    actionRef.current = {
      push: () => {
        void handleSendDailyPush();
      },
      ocr: () => {
        void handleSimulateMeterOcr();
      },
      sos: () => {
        void handleTriggerSos();
      },
    };
  }, [actionRef, handleSendDailyPush, handleSimulateMeterOcr, handleTriggerSos]);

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

    const data = await callWebhook({ text: trimmed, type: "text" });
    if (data) {
      const replyMsg: ChatMessage = {
        id: `msg-${Date.now()}-custom-out`,
        sender: "assistant",
        senderLabel: "Dhafra Water Ledger",
        timestamp: timeLabel,
        dir: data.dir,
        text: data.replyText,
      };
      onAppendMessages([workerMsg, replyMsg]);
      if (
        trimmed.toLowerCase().includes("sos") ||
        trimmed.toLowerCase().includes("valve") ||
        trimmed.toLowerCase().includes("leak")
      ) {
        onTriggerSos(LIWA_SPARE_MATCH);
      }
    } else {
      onAppendMessages([workerMsg]);
    }
    setBusyAction(null);
  }

  return (
    <section
      className="bg-white border border-[rgba(23,23,21,0.09)] rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col h-full overflow-hidden cinema-stage-enter"
      style={{ ["--stagger-idx" as string]: 2 }}
    >
      {/* Instrument Header */}
      <div className="px-5 py-4 border-b border-[rgba(23,23,21,0.09)] bg-[#171715] text-[#f6f5f1]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <MessageSquare
                className="w-4 h-4 text-[#a7d4dc]"
                strokeWidth={1.5}
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-medium leading-tight truncate">
                WhatsApp field stream
              </h2>
              <p className="text-xs text-[#a8a49c] font-mono-tabular truncate mt-0.5">
                {workerName} · {workerPhone}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 text-[11px] font-mono-tabular text-[#d6d3cd] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
            /api/whatsapp/webhook
          </span>
        </div>
      </div>

      {/* Field Dispatch Simulator */}
      <div className="p-4 bg-[#faf9f6] border-b border-[rgba(23,23,21,0.09)] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#52504a]">
            Field dispatch simulator
          </span>
          <span className="text-[11px] text-[#736f67] font-mono-tabular">
            Live sync
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleSendDailyPush()}
            className="w-full min-h-[40px] flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#0f4c5c] hover:bg-[#0a3844] active:scale-[0.99] disabled:opacity-60 text-white text-xs font-medium transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {busyAction === "push" ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <Send className="w-4 h-4 text-[#a7d4dc]" strokeWidth={1.5} />
              )}
              Send 06:00 push (Urdu / Arabic)
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono-tabular bg-white/15 rounded-sm text-white/90">
              P
            </kbd>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSimulateMeterOcr()}
              className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white hover:bg-[#efede7] active:scale-[0.985] border border-[rgba(23,23,21,0.12)] text-[#171715] text-xs font-medium transition-[background-color,border-color,transform] duration-150 cursor-pointer disabled:opacity-60"
            >
              <span className="flex items-center gap-2 truncate">
                {busyAction === "ocr" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0f4c5c]" strokeWidth={1.5} />
                ) : (
                  <Camera className="w-4 h-4 text-[#52504a]" strokeWidth={1.5} />
                )}
                <span className="truncate">Friday meter OCR</span>
              </span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono-tabular bg-[#efede7] rounded-sm text-[#52504a] shrink-0">
                M
              </kbd>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleTriggerSos()}
              className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white hover:bg-[#fdf2f2] active:scale-[0.985] border border-[rgba(185,28,28,0.22)] text-[#991b1b] text-xs font-medium transition-[background-color,border-color,transform] duration-150 cursor-pointer disabled:opacity-60"
            >
              <span className="flex items-center gap-2 truncate">
                {busyAction === "sos" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#b91c1c]" strokeWidth={1.5} />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#b91c1c]" strokeWidth={1.5} />
                )}
                <span className="truncate">Zone B valve SOS</span>
              </span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono-tabular bg-[#fee2e2] rounded-sm text-[#991b1b] shrink-0">
                S
              </kbd>
            </button>
          </div>
        </div>
      </div>

      {/* Chat Stream */}
      <div
        ref={streamRef}
        className="flex-1 min-h-[360px] max-h-[500px] overflow-y-auto p-4 space-y-3 bg-[#f1efe9]"
      >
        {messages.map((msg) => {
          const isAssistant = msg.sender === "assistant";
          const odometerDigits = ["0", "4", "8", "9", "2"];

          return (
            <div
              key={msg.id}
              className={`flex flex-col cinema-msg-enter ${
                isAssistant ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[92%] rounded-xl px-3.5 py-2.5 border ${
                  isAssistant
                    ? "bg-[#e8f1f3] border-[rgba(15,76,92,0.16)] text-[#171715] rounded-tr-xs"
                    : "bg-white border-[rgba(23,23,21,0.09)] text-[#171715] rounded-tl-xs"
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="text-[11px] font-medium text-[#0f4c5c]">
                    {msg.senderLabel}
                  </span>
                  <span className="text-[11px] text-[#736f67] flex items-center gap-1 font-mono-tabular">
                    {msg.timestamp}
                    {isAssistant && (
                      <CheckCheck className="w-3.5 h-3.5 text-[#0f4c5c]" strokeWidth={1.5} />
                    )}
                  </span>
                </div>

                {/* Mechanical Borehole Register Attachment */}
                {msg.attachment?.type === "meter_ocr" && (
                  <div className="my-2 rounded-lg bg-[#171715] text-[#f6f5f1] p-3 border border-[rgba(255,255,255,0.08)] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-tabular text-[#d6d3cd]">
                        {msg.attachment.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#4cc38a] font-mono-tabular">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                        {msg.attachment.badge}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 font-mono-tabular">
                      {odometerDigits.map((digit, idx) => (
                        <span
                          key={idx}
                          className="w-6 h-7 rounded-sm bg-[#262522] border border-white/10 flex items-center justify-center text-sm font-medium text-white"
                        >
                          {digit}
                        </span>
                      ))}
                      <span className="text-[#a8a49c] px-0.5">.</span>
                      <span className="w-6 h-7 rounded-sm bg-[#0f4c5c] border border-white/15 flex items-center justify-center text-sm font-medium text-white">
                        4
                      </span>
                      <span className="text-xs text-[#a8a49c] ml-1.5">m³</span>
                    </div>

                    <p className="text-[11px] font-mono-tabular text-[#a8a49c]">
                      {msg.attachment.subtitle}
                    </p>
                  </div>
                )}

                {/* Hydraulic Valve Fault Ticket Attachment */}
                {msg.attachment?.type === "broken_valve" && (
                  <div className="my-2 rounded-lg bg-[#fef2f2] border border-[rgba(185,28,28,0.22)] p-3 text-[#7f1d1d] space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-[#b91c1c] rounded-xs" />
                        {msg.attachment.title}
                      </span>
                      <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-sm bg-[#fee2e2] text-[#991b1b]">
                        {msg.attachment.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#991b1b]">
                      {msg.attachment.subtitle}
                    </p>
                  </div>
                )}

                <p
                  dir={msg.dir}
                  className="text-xs leading-relaxed whitespace-pre-line text-[#171715]"
                >
                  {msg.text}
                </p>

                {msg.spareMatch && (
                  <div className="mt-2.5 rounded-lg bg-white border border-[rgba(154,91,19,0.24)] p-3 text-[#171715] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#9a5b13] flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Liwa spare-part match (&lt; 60 min)
                      </span>
                      <span className="text-[11px] font-mono-tabular bg-[#fef3c7] text-[#92400e] px-2 py-0.5 rounded-sm">
                        ETA {msg.spareMatch.etaMinutes} min
                      </span>
                    </div>
                    <p className="text-xs font-medium">
                      {msg.spareMatch.supplierName} ({msg.spareMatch.distanceLabel})
                    </p>
                    <p className="text-[11px] text-[#52504a] tabular-nums">
                      {msg.spareMatch.partName} · AED {msg.spareMatch.priceAed}
                    </p>
                    <p className="text-[11px] text-[#0f4c5c] flex items-center gap-1.5 pt-0.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                      {msg.spareMatch.neighborBackup}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Message Composer */}
      <form
        onSubmit={handleSendCustomMessage}
        className="p-3 bg-white border-t border-[rgba(23,23,21,0.09)] flex items-center gap-2"
      >
        <input
          type="text"
          value={composerText}
          onChange={(e) => setComposerText(e.target.value)}
          placeholder='Reply ("runtime", "meter", "SOS leak")'
          className="flex-1 min-h-[38px] text-xs rounded-lg border border-[rgba(23,23,21,0.14)] bg-[#faf9f6] px-3 py-2 text-[#171715] placeholder:text-[#736f67] focus:outline-none focus:border-[#0f4c5c]"
        />
        <button
          type="submit"
          disabled={busyAction !== null || composerText.trim().length === 0}
          className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0f4c5c] hover:bg-[#0a3844] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
          Send
        </button>
      </form>
    </section>
  );
}
