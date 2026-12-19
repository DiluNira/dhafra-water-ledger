"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertOctagon,
  ArrowLeft,
  Camera,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Store,
  Wrench,
} from "lucide-react";
import { EmblemChip } from "./EmblemUI";
import {
  MOTION_EASE,
  PageTransition,
  SlidingTabPill,
  StaggerItem,
  StaggerList,
} from "./MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";
import {
  LIWA_SPARE_MATCH,
  LIWA_SUPPLIER_DIRECTORY,
  SparePartMatch,
} from "@/lib/farms";
import { compressImageForVision } from "@/lib/imageUpload";
import { buildWaMeLink, formatBrokenValveSosMessage } from "@/lib/messages";

const SIMPLE_ZONES = [
  { id: "Zone A", label: "Zone A", arabic: "المنطقة أ" },
  { id: "Zone B", label: "Zone B", arabic: "المنطقة ب" },
  { id: "Main Borehole", label: "Main Borehole", arabic: "البئر الرئيسي" },
];

interface VisionValveResult {
  mode: "gemini_vision_live" | "client_fallback_required";
  detectedIssue: string;
  recommendedPart: string;
  severity: "low" | "medium" | "high";
  confidencePct: number | null;
  sizeKb: number;
  matchedSupplier: SparePartMatch;
}

function matchSupplierByPart(recommendedPart: string): SparePartMatch {
  const lower = recommendedPart.toLowerCase();
  const matched = LIWA_SUPPLIER_DIRECTORY.find(
    (s) =>
      lower.includes("hdpe") && s.partName.toLowerCase().includes("hdpe")
        ? true
        : lower.includes("drip") && s.partName.toLowerCase().includes("drip")
          ? true
          : lower.includes("pvc") && s.partName.toLowerCase().includes("pvc")
            ? true
            : false
  );
  return matched ?? LIWA_SPARE_MATCH;
}

export default function SosPage() {
  const {
    activeFarm,
    isLocalDemoMode,
    language,
    testWhatsAppNumber,
    valveStatus,
    spareMatch,
    sosHistory,
    triggerValveSos,
    resolveValveSos,
  } = useAppState();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedZone, setSelectedZone] = useState<string>(SIMPLE_ZONES[1].id);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(
    LIWA_SUPPLIER_DIRECTORY[0].id
  );
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [visionDiag, setVisionDiag] = useState<VisionValveResult | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const activeSos = sosHistory.find((s) => s.status === "active");
  const chosenCatalogSupplier: SparePartMatch =
    LIWA_SUPPLIER_DIRECTORY.find((s) => s.id === selectedSupplierId) ??
    LIWA_SPARE_MATCH;
  const matchedSupplier = spareMatch ?? chosenCatalogSupplier;

  const sosWhatsAppUrl = useMemo(() => {
    const sosMsg = formatBrokenValveSosMessage({
      farmName: activeFarm.name,
      zone: selectedZone,
      language,
    });
    return buildWaMeLink(sosMsg.text, testWhatsAppNumber);
  }, [activeFarm.name, selectedZone, language, testWhatsAppNumber]);

  function handleDemoSpareMatch(
    supplier: SparePartMatch = chosenCatalogSupplier,
    issueOverride?: string
  ) {
    const result = triggerValveSos({
      zone: selectedZone,
      issue:
        issueOverride ??
        visionDiag?.detectedIssue ??
        'Broken 2" PVC Valve — urgent leak',
      match: supplier,
    });
    if (result.localOnly) {
      setDemoNotice(
        "Logged in Interactive Demo Mode (Local Only — sign in to save to Neon)."
      );
    } else {
      setDemoNotice(null);
    }
  }

  async function handleValvePhotoSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzingPhoto(true);
    setPhotoError(null);

    try {
      const compressed = await compressImageForVision(file, 1024, 0.78);
      setPhotoPreviewUrl(compressed.dataUrl);

      const res = await fetch("/api/vision/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.imageBase64,
          mimeType: compressed.mimeType,
          task: "valve_sos",
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        mode?: "gemini_vision_live" | "client_fallback_required";
        detectedIssue?: string;
        recommendedPart?: string;
        severity?: "low" | "medium" | "high";
        confidencePct?: number;
        error?: string;
      };

      if (!res.ok) {
        setPhotoError(
          json.error ??
            "Could not analyze photo. Select a Liwa supplier below to dispatch."
        );
      } else if (json.mode === "gemini_vision_live") {
        const part = json.recommendedPart || LIWA_SPARE_MATCH.partName;
        const supplier = matchSupplierByPart(part);
        setSelectedSupplierId(supplier.id);
        setVisionDiag({
          mode: "gemini_vision_live",
          detectedIssue:
            json.detectedIssue || 'Cracked 2" Schedule-80 PVC Ball Valve',
          recommendedPart: part,
          severity: json.severity || "high",
          confidencePct:
            typeof json.confidencePct === "number" ? json.confidencePct : 88,
          sizeKb: compressed.sizeKb,
          matchedSupplier: supplier,
        });
      } else {
        setVisionDiag({
          mode: "client_fallback_required",
          detectedIssue:
            'Photo attached — confirm leak severity & valve size (default: 2" PVC Ball Valve)',
          recommendedPart: chosenCatalogSupplier.partName,
          severity: "medium",
          confidencePct: null,
          sizeKb: compressed.sizeKb,
          matchedSupplier: chosenCatalogSupplier,
        });
      }
    } catch {
      setPhotoError(
        "Could not read that image file. Try another JPEG/PNG photo or pick a supplier below."
      );
    } finally {
      setAnalyzingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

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
            Broken Valve SOS
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#C2410C] dark:text-[#F97316]"
          >
            طوارئ كسر المحبس
          </span>
        </div>
        <p className="text-base text-[var(--ink-secondary)]">
          Snap a photo of the broken valve or tap where the leak is to match a
          spare part across Liwa &amp; Al Dhafra.
        </p>
      </div>

      {isLocalDemoMode && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#1D6FA5]/30 bg-[#1D6FA5]/8 px-4 py-3 text-sm text-[var(--ink-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D6FA5] dark:text-[#2E93D6]" />
          <span>
            <strong className="font-semibold text-[var(--ink-primary)]">
              Interactive Demo Mode (Local Only — sign in to save to Neon).
            </strong>{" "}
            The photo is attached for the supplier and you confirm the fault and valve size. SOS dispatches update local state
            without mutating live database records.
          </span>
        </div>
      )}

      {/* High-Contrast, Calm SOS Card */}
      <section className="emblem-card p-5 sm:p-6 space-y-6">
        {/* Step 1: Simple Zone Selector with SlidingTabPill */}
        <div className="space-y-3">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            1. Choose where the valve broke
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1.5">
            {SIMPLE_ZONES.map((z) => {
              const active = selectedZone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZone(z.id)}
                  className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-2 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                    active
                      ? "text-[#F3F6F4]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {active && (
                    <SlidingTabPill
                      layoutId="sos-zone-pill"
                      className="bg-[var(--primary)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.28)]"
                    />
                  )}
                  <span className="relative z-10 text-base font-semibold">
                    {z.label}
                  </span>
                  <span
                    dir="rtl"
                    className={`relative z-10 font-arabic text-xs ${
                      active ? "text-[#DEC298]" : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {z.arabic}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Real Valve Photo Diagnostics Uploader */}
        <div className="rounded-2xl border border-dashed border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                2. Snap / Upload Broken Valve Photo
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Attaches the photo. You confirm the fault, then we match a part from the demo catalog
              </p>
            </div>
            <label className="dwl-btn dwl-btn-secondary !min-h-[44px] cursor-pointer">
              {analyzingPhoto ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#C2410C]" />
              ) : (
                <Camera className="h-4 w-4 text-[#C2410C] dark:text-[#F97316]" />
              )}
              <span>
                {analyzingPhoto
                  ? "Diagnosing valve..."
                  : "Snap / Upload Broken Valve Photo"}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                disabled={analyzingPhoto}
                onChange={(e) => void handleValvePhotoSelected(e)}
                className="sr-only"
              />
            </label>
          </div>

          {photoPreviewUrl && visionDiag && (
            <div className="flex flex-col sm:flex-row items-start gap-3.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreviewUrl}
                alt="Uploaded broken irrigation valve preview"
                className="h-24 w-32 rounded-lg border border-[var(--hairline)] object-cover shrink-0"
              />
              <div className="flex-1 space-y-1.5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <EmblemChip
                    variant={
                      visionDiag.mode === "gemini_vision_live"
                        ? "water"
                        : "gold"
                    }
                  >
                    {visionDiag.mode === "gemini_vision_live"
                      ? `Live Vision Diagnosis${visionDiag.confidencePct !== null ? ` · ${visionDiag.confidencePct}%` : ""}`
                      : "Photo Attached · Manual Confirm"}
                  </EmblemChip>
                  <EmblemChip
                    variant={visionDiag.severity === "high" ? "sos" : "gold"}
                  >
                    Severity: {visionDiag.severity.toUpperCase()}
                  </EmblemChip>
                </div>
                <p className="font-semibold text-[var(--ink-primary)] flex items-start gap-1.5">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#C2410C] dark:text-[#F97316] mt-0.5" />
                  <span>{visionDiag.detectedIssue}</span>
                </p>
                <p className="text-[var(--ink-secondary)]">
                  Recommended part:{" "}
                  <strong className="text-[var(--ink-primary)]">
                    {visionDiag.recommendedPart}
                  </strong>{" "}
                  · Closest match: {visionDiag.matchedSupplier.supplierName} (ETA{" "}
                  {visionDiag.matchedSupplier.etaMinutes} min)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    handleDemoSpareMatch(
                      visionDiag.matchedSupplier,
                      visionDiag.detectedIssue
                    )
                  }
                  className="dwl-btn dwl-btn-sos !min-h-[38px] !text-xs mt-1"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Dispatch Matched Part for This Photo</span>
                </button>
              </div>
            </div>
          )}

          {photoError && (
            <p className="text-xs font-medium text-[#C2410C] dark:text-[#F97316]">
              {photoError}
            </p>
          )}
        </div>

        {/* Step 3: Big Unmistakable SOS Button + Demo Button */}
        <div className="space-y-3">
          <a
            href={sosWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dwl-btn dwl-btn-sos dwl-btn-lg w-full !min-h-[58px] !text-base sm:!text-lg"
          >
            <AlertOctagon className="w-5 h-5 shrink-0" />
            <span>Report Broken Valve via WhatsApp</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>

          <button
            type="button"
            onClick={() => handleDemoSpareMatch(chosenCatalogSupplier)}
            className="dwl-btn dwl-btn-secondary dwl-btn-lg w-full !min-h-[52px]"
          >
            <Wrench className="w-5 h-5 text-[#C2410C] dark:text-[#F97316] shrink-0" />
            <span>Test Liwa Spare-Part Match (Demo)</span>
          </button>
        </div>

        {demoNotice && (
          <p className="text-xs font-medium text-[#1D6FA5] dark:text-[#2E93D6]">
            {demoNotice}
          </p>
        )}
      </section>

      {/* Active Alert Card with 8px Pulsing Beacon Ring & Smooth AnimatePresence Collapse on Resolve */}
      <AnimatePresence mode="wait" initial={false}>
        {valveStatus === "sos" ? (
          <motion.section
            key="sos-active-card"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97, height: 0 }}
            transition={{ duration: 0.26, ease: MOTION_EASE }}
            className="overflow-hidden rounded-2xl border-2 border-[#C2410C]/55 dark:border-[#F97316]/55 bg-[#FFF7ED] dark:bg-[#2A150B] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 text-lg font-bold text-[#C2410C] dark:text-[#F97316]">
                <span
                  aria-hidden="true"
                  className="relative flex h-2 w-2 shrink-0"
                >
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C2410C] opacity-75 dark:bg-[#F97316]" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C2410C] dark:bg-[#F97316]" />
                </span>
                <AlertOctagon className="w-5 h-5 shrink-0" />
                <span>{activeSos?.zone ?? selectedZone} — Help Found</span>
              </div>
              <div className="flex items-center gap-1.5">
                <EmblemChip variant="gold">Demo Catalog</EmblemChip>
                <EmblemChip variant="sos">
                  ETA {matchedSupplier.etaMinutes} min
                </EmblemChip>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] p-4 space-y-3 text-base">
              <div>
                <p className="text-sm text-[var(--ink-muted)]">
                  Matched Al Dhafra Supplier
                </p>
                <p className="font-semibold text-[var(--ink-primary)]">
                  {matchedSupplier.supplierName}
                </p>
                <p className="text-sm text-[var(--ink-secondary)] flex items-center gap-1.5 mt-0.5">
                  <Clock className="w-4 h-4 text-[#C2410C] dark:text-[#F97316] shrink-0" />
                  <span>
                    {matchedSupplier.distanceLabel} · About{" "}
                    {matchedSupplier.etaMinutes} min away
                  </span>
                </p>
              </div>

              <div className="pt-2 border-t border-[var(--hairline-subtle)]">
                <p className="text-sm text-[var(--ink-muted)]">
                  Replacement Part
                </p>
                <p className="font-semibold text-[var(--ink-primary)]">
                  {matchedSupplier.partName} — AED {matchedSupplier.priceAed}
                </p>
              </div>

              <div className="pt-2 border-t border-[var(--hairline-subtle)] flex items-start gap-2 text-sm sm:text-base text-[#1D6FA5] dark:text-[#2E93D6]">
                <MapPin className="w-4 h-4 shrink-0 mt-1" />
                <span>{matchedSupplier.neighborBackup}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => resolveValveSos(activeSos?.id)}
              className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[54px]"
            >
              <ShieldCheck className="w-5 h-5 text-[#DEC298] shrink-0" />
              <span>Mark Valve Repaired</span>
            </button>
          </motion.section>
        ) : (
          <motion.section
            key="sos-clear-card"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.22, ease: MOTION_EASE }}
            className="emblem-card p-5 sm:p-6 flex items-center gap-3.5 text-base text-[var(--ink-secondary)]"
          >
            <ShieldCheck className="w-6 h-6 text-[#157347] dark:text-[#34D399] shrink-0" />
            <span>
              All valves on{" "}
              <strong className="text-[var(--ink-primary)]">
                {activeFarm.shortName}
              </strong>{" "}
              are working normally.
            </span>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Multi-Supplier Liwa Agricultural Hardware Directory (Demo Catalog) */}
      <section
        aria-label="Liwa agricultural hardware directory"
        className="space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-[#9F7C50] dark:text-[#DEC298]" />
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Al Dhafra Agricultural Hardware Directory
            </h2>
          </div>
          <EmblemChip variant="gold">Demo Catalog (3 Suppliers)</EmblemChip>
        </div>
        <p className="text-sm text-[var(--ink-secondary)]">
          Representative Mezaira&apos;a, Madinat Zayed, and Ghayathi irrigation
          parts suppliers (demo catalog for rapid valve-SOS dispatch).
        </p>

        <StaggerList className="grid grid-cols-1 gap-3">
          {LIWA_SUPPLIER_DIRECTORY.map((supplier) => {
            const isSelected = supplier.id === selectedSupplierId;
            return (
              <StaggerItem key={supplier.id}>
                <div
                  className={`emblem-card emblem-card-interactive p-4 sm:p-5 space-y-2.5 ${
                    isSelected
                      ? "!border-[#C4A47C] dark:!border-[#DEC298] ring-1 ring-[#C4A47C]/35"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {supplier.supplierName}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                        {supplier.town} · {supplier.distanceLabel} · ETA{" "}
                        {supplier.etaMinutes} min
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <EmblemChip variant="water">Demo Catalog</EmblemChip>
                      <span className="font-mono-tabular text-xs font-semibold text-[#157347] dark:text-[#34D399]">
                        AED {supplier.priceAed}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--ink-primary)]">
                    {supplier.partName}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {supplier.stockNote} · Backup: {supplier.neighborBackup}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSupplierId(supplier.id);
                      handleDemoSpareMatch(supplier);
                    }}
                    className="dwl-btn dwl-btn-secondary !min-h-[40px] !text-xs"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Select &amp; Dispatch This Supplier (Demo)</span>
                  </button>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerList>
      </section>
    </PageTransition>
  );
}
