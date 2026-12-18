"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { EmblemChip } from "./EmblemUI";
import { useAppState } from "@/context/AppStateContext";
import {
  buildWaMeLink,
  formatMeterPhotoCheckinMessage,
} from "@/lib/messages";

export default function MeterPage() {
  const {
    activeFarm,
    isLocalDemoMode,
    palmCount,
    mode,
    salinity,
    language,
    testWhatsAppNumber,
    calc,
    ocrLogs,
    recordMeterOcr,
  } = useAppState();

  const latestReg = ocrLogs[0]?.registerM3 ?? activeFarm.baseRegisterM3;
  const defaultNextReg = (
    latestReg + Number((calc.totalDailyLitres / 1000).toFixed(1))
  ).toFixed(1);

  const [registerInput, setRegisterInput] = useState<string>(defaultNextReg);
  const [lastFarmId, setLastFarmId] = useState<string>(activeFarm.id);
  const [submittingOcr, setSubmittingOcr] = useState(false);
  const [ocrFeedback, setOcrFeedback] = useState<string | null>(null);

  if (lastFarmId !== activeFarm.id) {
    setLastFarmId(activeFarm.id);
    setRegisterInput(defaultNextReg);
    setOcrFeedback(null);
  }

  const parsedReg = Number(registerInput);
  const validReg =
    Number.isFinite(parsedReg) && parsedReg > 0
      ? parsedReg
      : Number(defaultNextReg);

  const whatsappMeterUrl = useMemo(() => {
    const msg = formatMeterPhotoCheckinMessage({
      farmName: activeFarm.name,
      meterId: activeFarm.meterId,
      registerM3: validReg,
      language,
    });
    return buildWaMeLink(msg.text, testWhatsAppNumber);
  }, [
    activeFarm.name,
    activeFarm.meterId,
    validReg,
    language,
    testWhatsAppNumber,
  ]);

  async function handleSimulateMeterReading() {
    if (submittingOcr) return;
    setSubmittingOcr(true);
    setOcrFeedback(null);

    let pumped = calc.totalDailyLitres;
    let saved = calc.dailySavedLitres;

    try {
      const res = await fetch("/api/whatsapp/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: activeFarm.workerPhone,
          farmName: activeFarm.name,
          palmCount,
          mode,
          salinity,
          type: "image",
          text: `Friday meter OCR (simulated) ${activeFarm.meterId}`,
          registerM3: validReg,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.calculation?.totalDailyLitres) {
          pumped = json.calculation.totalDailyLitres;
          saved = Math.max(0, json.calculation.baselineDailyLitres - pumped);
        }
      }
    } catch {
      // Offline graceful fallback already initialized
    }

    const result = recordMeterOcr({
      registerM3: validReg,
      pumpedLitresToday: pumped,
      savedLitresToday: saved,
      source: "Manual Simulator",
      confidencePct: 99.3,
    });

    setRegisterInput(
      (validReg + Number((pumped / 1000).toFixed(1))).toFixed(1)
    );
    const modeNote = result.localOnly
      ? " (Interactive Demo Mode — Local Only)"
      : " (Saved to Neon)";
    setOcrFeedback(
      `Simulated OCR logged: ${validReg.toFixed(1)} m³ · Simulated savings today: +${saved.toLocaleString()} L${modeNote}`
    );
    setSubmittingOcr(false);
  }

  const recentThree = ocrLogs.slice(0, 3);

  return (
    <div className="space-y-6">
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
            Meter Photo
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            صورة العداد الأسبوعية
          </span>
        </div>
        <p className="text-base text-[var(--ink-secondary)]">
          Send your weekly borehole meter number on Friday. In-app OCR extraction
          is currently simulated for demo verification.
        </p>
      </div>

      {isLocalDemoMode && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#1D6FA5]/30 bg-[#1D6FA5]/8 px-4 py-3 text-sm text-[var(--ink-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D6FA5] dark:text-[#2E93D6]" />
          <span>
            <strong className="font-semibold text-[var(--ink-primary)]">
              Interactive Demo Mode (Local Only — sign in to save to Neon).
            </strong>{" "}
            Simulated meter readings update your local ledger without mutating
            live database rows.
          </span>
        </div>
      )}

      {/* Simple 1-Card Step-by-Step Form */}
      <section className="emblem-card p-5 sm:p-6 space-y-5 emblem-stage-enter">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-sm font-medium text-[var(--ink-muted)]">
              Farm Meter ID
            </p>
            <p className="text-xl font-bold font-mono-tabular text-[var(--ink-primary)] mt-0.5">
              {activeFarm.meterId}
            </p>
          </div>
          <EmblemChip variant="gold">Simulated OCR (Demo)</EmblemChip>
        </div>

        {/* Mechanical Borehole Water-Meter Odometer Drum (decimal digit in terracotta) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4">
          <div>
            <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
              Mechanical Register
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">
              Red decimal cell mirrors UAE borehole meters
            </p>
          </div>
          <div className="inline-flex items-center gap-2">
            <div
              className="odometer-drum"
              role="img"
              aria-label={`Odometer reading ${validReg.toFixed(1)} cubic metres`}
            >
              {validReg
                .toFixed(1)
                .padStart(7, "0")
                .replace(".", "")
                .split("")
                .map((digit, i, arr) => (
                  <span
                    key={i}
                    className={`odometer-digit ${i === arr.length - 1 ? "odometer-digit-decimal" : ""}`}
                  >
                    {digit}
                  </span>
                ))}
            </div>
            <span className="font-mono-tabular text-sm font-bold text-[var(--ink-secondary)]">
              m³
            </span>
          </div>
        </div>

        {/* Large Numeric Reading Input */}
        <div className="space-y-2">
          <label
            htmlFor="meter-reading-input"
            className="block text-base font-semibold text-[var(--ink-primary)]"
          >
            1. Enter meter reading (m³)
          </label>
          <div className="flex items-center gap-3">
            <input
              id="meter-reading-input"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="1"
              value={registerInput}
              onChange={(e) => setRegisterInput(e.target.value)}
              className="flex-1 min-w-0 min-h-[58px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] px-4 py-3 text-2xl font-mono-tabular font-bold text-[var(--ink-primary)] focus:outline-none focus:border-[#1D6FA5] dark:focus:border-[#2E93D6]"
            />
            <span className="text-lg font-mono-tabular font-semibold text-[var(--ink-secondary)] shrink-0">
              m³
            </span>
          </div>
          <p className="text-sm text-[var(--ink-muted)] font-mono-tabular">
            Last: {latestReg.toFixed(1)} m³ (simulated reading)
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-1">
          <a
            href={whatsappMeterUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[56px]"
          >
            <Camera className="w-5 h-5 text-[#DEC298] shrink-0" />
            <span>Send Meter Photo via WhatsApp</span>
            <ExternalLink className="w-4 h-4 text-[#DEC298] shrink-0" />
          </a>

          <button
            type="button"
            disabled={submittingOcr}
            onClick={() => void handleSimulateMeterReading()}
            className="dwl-btn dwl-btn-secondary dwl-btn-lg w-full !min-h-[52px]"
          >
            {submittingOcr ? (
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-[#1D6FA5] dark:text-[#2E93D6] shrink-0" />
            )}
            <span>Simulate Meter Reading (Demo OCR)</span>
          </button>
        </div>

        {ocrFeedback && (
          <div className="rounded-xl border border-[#157347]/35 dark:border-[#34D399]/35 bg-[#157347]/10 dark:bg-[#184A3B]/45 p-4 text-sm sm:text-base text-[#14362B] dark:text-[#D1FAE5] flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#157347] dark:text-[#34D399] mt-0.5" />
            <span>{ocrFeedback}</span>
          </div>
        )}
      </section>

      {/* Clean Simple List of Last 3 Simulated Readings */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
            Last 3 Readings
          </h2>
          <span className="text-sm text-[var(--ink-muted)]">
            {activeFarm.meterId}
          </span>
        </div>

        <div className="space-y-3">
          {recentThree.map((log) => (
            <div
              key={log.id}
              className="emblem-card p-4 sm:p-5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-semibold text-[var(--ink-primary)]">
                  {log.dateLabel}
                </span>
                <EmblemChip variant="gold">Simulated OCR</EmblemChip>
              </div>
              <p className="text-sm sm:text-base text-[var(--ink-secondary)] font-mono-tabular">
                <strong className="text-[var(--ink-primary)]">
                  {log.registerM3.toFixed(1)} m³
                </strong>{" "}
                (simulated reading) ·{" "}
                <span className="text-[#157347] dark:text-[#34D399] font-semibold">
                  +{log.savedLitres.toLocaleString()} L saved
                </span>
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
