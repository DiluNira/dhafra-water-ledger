"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ChatMessage, LIWA_SPARE_MATCH, SparePartMatch } from "@/lib/farms";
import { IrrigationMode, SalinityTier, WorkerLanguage } from "@/lib/irrigation";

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
}: WhatsAppPanelProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [composerText, setComposerText] = useState("");

  async function callWebhook(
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
  } | null> {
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
  }

  async function handleSendDailyPush() {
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
          senderLabel: "Dhafra Water Ledger Bot (6:00 AM Push)",
          timestamp: nowTimeLabel(),
          dir: data.dir,
          text: data.replyText,
        },
      ]);
    }
    setBusyAction(null);
  }

  async function handleSimulateMeterOcr() {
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
          text: `Friday borehole meter photo uploaded (${meterId}).`,
          attachment: {
            type: "meter_ocr",
            title: `Borehole Meter ${meterId}`,
            subtitle: `OCR Digits: 04,892.4 m³ · Flow: ${pumped.toLocaleString()} L`,
            badge: "OCR 99.1% Match",
          },
        },
        {
          id: `msg-${Date.now()}-ocr-out`,
          sender: "assistant",
          senderLabel: "Dhafra Water Ledger Bot",
          timestamp: timeLabel,
          dir: "ltr",
          text: data.replyText,
        },
      ]);

      onMeterOcrVerified(pumped, saved);
    }
    setBusyAction(null);
  }

  async function handleTriggerSos() {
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
          text: "SOS! Zone B 2-inch PVC main valve cracked & leaking.",
          attachment: {
            type: "broken_valve",
            title: 'Zone B · 2" PVC Valve Crack',
            subtitle: "Photo flagged as Urgent Hydraulic Leak",
            badge: "SOS Dispatched",
          },
        },
        {
          id: `msg-${Date.now()}-sos-out`,
          sender: "assistant",
          senderLabel: "Dhafra Water Ledger Bot",
          timestamp: timeLabel,
          dir: "ltr",
          text: data.replyText,
          spareMatch: LIWA_SPARE_MATCH,
        },
      ]);
      onTriggerSos(LIWA_SPARE_MATCH);
    }
    setBusyAction(null);
  }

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
        senderLabel: "Dhafra Water Ledger Bot",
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
    <section className="bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-[#0f4c5c] text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold leading-tight">
                Live WhatsApp Business Stream
              </h2>
              <p className="text-xs text-teal-100/85">
                Worker: {workerName} ({workerPhone})
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-300/30 px-2.5 py-1 text-[11px] font-medium text-emerald-100">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            /api/whatsapp/webhook
          </span>
        </div>
      </div>

      {/* 3 One-Click Judge Demo Buttons */}
      <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#0f4c5c]" />
            One-Click Judge Simulator
          </span>
          <span className="text-[11px] text-slate-400">
            Syncs live to KPIs &amp; Chart
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleSendDailyPush}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0f4c5c] hover:bg-[#0a3642] disabled:opacity-60 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {busyAction === "push" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4 text-emerald-300" />
              )}
              Send 6:00 AM Push (Urdu/Arabic)
            </span>
            <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded-md">
              Live Open-Meteo ET0
            </span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSimulateMeterOcr}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busyAction === "ocr" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5 text-emerald-700" />
              )}
              Simulate Worker Meter Photo OCR
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleTriggerSos}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busyAction === "sos" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              )}
              Trigger Broken Valve Photo SOS
            </button>
          </div>
        </div>
      </div>

      {/* Chat Stream */}
      <div className="flex-1 min-h-[360px] max-h-[520px] overflow-y-auto p-4 space-y-3 bg-[#efeae2]/65">
        {messages.map((msg) => {
          const isAssistant = msg.sender === "assistant";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isAssistant ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-xs border ${
                  isAssistant
                    ? "bg-[#dcfce7] border-emerald-200 text-slate-900 rounded-tr-xs"
                    : "bg-white border-slate-200 text-slate-900 rounded-tl-xs"
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="text-[11px] font-semibold text-[#0f4c5c]">
                    {msg.senderLabel}
                  </span>
                  <span className="text-[10px] text-slate-500 flex items-center gap-1 tabular-nums">
                    {msg.timestamp}
                    {isAssistant && (
                      <CheckCheck className="w-3 h-3 text-sky-600" />
                    )}
                  </span>
                </div>

                {msg.attachment && (
                  <div
                    className={`mb-2 rounded-xl p-2.5 border ${
                      msg.attachment.type === "meter_ocr"
                        ? "bg-slate-900 text-white border-slate-700"
                        : "bg-rose-950 text-white border-rose-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-semibold flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 opacity-80" />
                        {msg.attachment.title}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          msg.attachment.type === "meter_ocr"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/25 text-rose-200"
                        }`}
                      >
                        {msg.attachment.badge}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-200">
                      {msg.attachment.subtitle}
                    </p>
                  </div>
                )}

                <p
                  dir={msg.dir}
                  className="text-xs leading-relaxed whitespace-pre-line"
                >
                  {msg.text}
                </p>

                {msg.spareMatch && (
                  <div className="mt-2.5 rounded-xl bg-white border border-amber-200 p-2.5 text-slate-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                        <Wrench className="w-3.5 h-3.5" />
                        Liwa Spare-Part Match (&lt; 60 min)
                      </span>
                      <span className="text-[10px] font-semibold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                        ETA {msg.spareMatch.etaMinutes} min
                      </span>
                    </div>
                    <p className="text-xs font-medium">
                      {msg.spareMatch.supplierName} ({msg.spareMatch.distanceLabel})
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {msg.spareMatch.partName} · AED {msg.spareMatch.priceAed}
                    </p>
                    <p className="text-[11px] text-[#0f4c5c] flex items-center gap-1 pt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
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
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={composerText}
          onChange={(e) => setComposerText(e.target.value)}
          placeholder='Test worker reply (e.g., "runtime", "meter", "SOS leak")'
          className="flex-1 text-xs rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/30 focus:border-[#0f4c5c]"
        />
        <button
          type="submit"
          disabled={busyAction !== null || composerText.trim().length === 0}
          className="px-3 py-2 rounded-xl bg-[#0f4c5c] hover:bg-[#0a3642] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </section>
  );
}
