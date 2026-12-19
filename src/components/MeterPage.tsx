"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { EmblemChip } from "./EmblemUI";
import { useAppState } from "@/context/AppStateContext";
import { compressImageForVision } from "@/lib/imageUpload";
import {
  buildWaMeLink,
  formatMeterPhotoCheckinMessage,
} from "@/lib/messages";

interface VisionMeterResult {
  mode: "gemini_vision_live" | "client_fallback_required";
  registerM3: number | null;
  confidencePct: number | null;
  rawText: string;
  sizeKb: number;
  warning?: string;
}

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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [registerInput, setRegisterInput] = useState<string>(defaultNextReg);
  const [lastFarmId, setLastFarmId] = useState<string>(activeFarm.id);
  const [submittingOcr, setSubmittingOcr] = useState(false);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<VisionMeterResult | null>(
    null
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [ocrFeedback, setOcrFeedback] = useState<string | null>(null);

  if (lastFarmId !== activeFarm.id) {
    setLastFarmId(activeFarm.id);
    setRegisterInput(defaultNextReg);
    setOcrFeedback(null);
    setVisionResult(null);
    setPhotoPreviewUrl(null);
    setPhotoError(null);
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

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzingPhoto(true);
    setPhotoError(null);
    setOcrFeedback(null);

    try {
      const compressed = await compressImageForVision(file, 1024, 0.78);
      setPhotoPreviewUrl(compressed.dataUrl);

      const res = await fetch("/api/vision/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.imageBase64,
          mimeType: compressed.mimeType,
          task: "meter_ocr",
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        mode?: "gemini_vision_live" | "client_fallback_required";
        registerM3?: number | null;
        confidencePct?: number;
        rawText?: string;
        warning?: string;
        error?: string;
      };

      if (!res.ok) {
        setPhotoError(
          json.error ?? "Photo upload could not be processed. Enter reading manually below."
        );
        setVisionResult({
          mode: "client_fallback_required",
          registerM3: null,
          confidencePct: null,
          rawText: "",
          sizeKb: compressed.sizeKb,
        });
      } else if (json.mode === "gemini_vision_live") {
        const extractedReg =
          typeof json.registerM3 === "number" && Number.isFinite(json.registerM3)
            ? Number(json.registerM3.toFixed(1))
            : null;
        if (extractedReg !== null && extractedReg > 0) {
          setRegisterInput(extractedReg.toFixed(1));
        }
        setVisionResult({
          mode: "gemini_vision_live",
          registerM3: extractedReg,
          confidencePct:
            typeof json.confidencePct === "number" ? json.confidencePct : 92,
          rawText: json.rawText ?? "",
          sizeKb: compressed.sizeKb,
        });
      } else {
        setVisionResult({
          mode: "client_fallback_required",
          registerM3: null,
          confidencePct: null,
          rawText: "",
          sizeKb: compressed.sizeKb,
          warning: json.warning,
        });
      }
    } catch {
      setPhotoError(
        "Could not read that image file. Try a clearer JPEG/PNG photo or type the reading below."
      );
    } finally {
      setAnalyzingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleSaveMeterReading() {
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
          text: `Meter photo reading ${activeFarm.meterId}`,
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

    const isLiveVision =
      visionResult?.mode === "gemini_vision_live" &&
      visionResult.registerM3 !== null;
    const sourceLabel = isLiveVision
      ? "Live Vision OCR"
      : photoPreviewUrl
        ? "Client OCR / Manual"
        : "Manual Simulator";

    const result = recordMeterOcr({
      registerM3: validReg,
      pumpedLitresToday: pumped,
      savedLitresToday: saved,
      source: sourceLabel,
      confidencePct: isLiveVision ? (visionResult.confidencePct ?? 95) : 99.3,
    });

    setRegisterInput(
      (validReg + Number((pumped / 1000).toFixed(1))).toFixed(1)
    );
    const modeNote = result.localOnly
      ? " (Interactive Demo Mode — Local Only)"
      : " (Saved to Neon)";
    setOcrFeedback(
      `${sourceLabel} logged: ${validReg.toFixed(1)} m³ · Daily savings: +${saved.toLocaleString()} L${modeNote}`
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
          Snap or upload your borehole meter photo to extract the m³ register,
          confirm the digits below, and update your farm ledger.
        </p>
      </div>

      {isLocalDemoMode && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#1D6FA5]/30 bg-[#1D6FA5]/8 px-4 py-3 text-sm text-[var(--ink-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D6FA5] dark:text-[#2E93D6]" />
          <span>
            <strong className="font-semibold text-[var(--ink-primary)]">
              Interactive Demo Mode (Local Only — sign in to save to Neon).
            </strong>{" "}
            The photo is attached and you confirm the reading (automatic reading is optional and not active in this demo). Saved readings update your
            local odometer without mutating database rows.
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
          {visionResult?.mode === "gemini_vision_live" ? (
            <EmblemChip variant="water">
              Live Vision OCR
              {visionResult.confidencePct !== null
                ? ` · ${visionResult.confidencePct}%`
                : ""}
            </EmblemChip>
          ) : visionResult?.mode === "client_fallback_required" ? (
            <EmblemChip variant="gold">Client OCR / Manual</EmblemChip>
          ) : (
            <EmblemChip variant="gold">Manual confirm</EmblemChip>
          )}
        </div>

        {/* Real Meter Photo Uploader */}
        <div className="rounded-2xl border border-dashed border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                1. Snap / Upload Real Meter Photo
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Auto-compressed client-side (max 1024px JPEG) before OCR
              </p>
            </div>
            <label className="dwl-btn dwl-btn-secondary !min-h-[44px] cursor-pointer">
              {analyzingPhoto ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#1D6FA5]" />
              ) : (
                <Upload className="h-4 w-4 text-[#1D6FA5] dark:text-[#2E93D6]" />
              )}
              <span>
                {analyzingPhoto
                  ? "Reading meter..."
                  : "Snap / Upload Real Meter Photo"}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                disabled={analyzingPhoto}
                onChange={(e) => void handlePhotoSelected(e)}
                className="sr-only"
              />
            </label>
          </div>

          {photoPreviewUrl && (
            <div className="flex flex-col sm:flex-row items-start gap-3 pt-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreviewUrl}
                alt="Uploaded borehole water meter preview"
                className="h-24 w-32 rounded-xl border border-[var(--hairline)] object-cover shrink-0"
              />
              <div className="space-y-1 text-xs sm:text-sm text-[var(--ink-secondary)]">
                {visionResult?.mode === "gemini_vision_live" ? (
                  <>
                    <p className="flex items-center gap-1.5 font-semibold text-[#157347] dark:text-[#34D399]">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>
                        {visionResult.registerM3 !== null
                          ? `Extracted ${visionResult.registerM3.toFixed(1)} m³ (${visionResult.confidencePct ?? 92}% confidence)`
                          : "Photo analyzed — confirm or type digits below"}
                      </span>
                    </p>
                    {visionResult.rawText && (
                      <p className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                        Detected text: {visionResult.rawText}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-[var(--ink-secondary)]">
                    Photo attached ({visionResult?.sizeKb ?? 0} KB). Live Vision
                    key is not active in this environment — confirm or edit the
                    meter reading manually below.
                  </p>
                )}
              </div>
            </div>
          )}

          {photoError && (
            <p className="text-xs font-medium text-[#C2410C] dark:text-[#F97316]">
              {photoError}
            </p>
          )}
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
            2. Confirm or edit meter reading (m³)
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
            Last recorded: {latestReg.toFixed(1)} m³
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-1">
          <button
            type="button"
            disabled={submittingOcr}
            onClick={() => void handleSaveMeterReading()}
            className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[56px]"
          >
            {submittingOcr ? (
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-[#DEC298] shrink-0" />
            )}
            <span>Save Reading</span>
          </button>

          <a
            href={whatsappMeterUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-secondary dwl-btn-lg w-full !min-h-[52px]"
          >
            <Camera className="w-5 h-5 text-[#1D6FA5] dark:text-[#2E93D6] shrink-0" />
            <span>Send Meter Photo via WhatsApp</span>
            <ExternalLink className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          </a>
        </div>

        {ocrFeedback && (
          <div className="rounded-xl border border-[#157347]/35 dark:border-[#34D399]/35 bg-[#157347]/10 dark:bg-[#184A3B]/45 p-4 text-sm sm:text-base text-[#14362B] dark:text-[#D1FAE5] flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#157347] dark:text-[#34D399] mt-0.5" />
            <span>{ocrFeedback}</span>
          </div>
        )}
      </section>

      {/* Clean Simple List of Last 3 Readings */}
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
                <EmblemChip
                  variant={log.source === "Live Vision OCR" ? "water" : "gold"}
                >
                  {log.source || "Simulated OCR"}
                </EmblemChip>
              </div>
              <p className="text-sm sm:text-base text-[var(--ink-secondary)] font-mono-tabular">
                <strong className="text-[var(--ink-primary)]">
                  {log.registerM3.toFixed(1)} m³
                </strong>{" "}
                ·{" "}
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
