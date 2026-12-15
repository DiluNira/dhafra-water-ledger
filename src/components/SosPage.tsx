"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { EmblemChip } from "./EmblemUI";
import { useAppState } from "@/context/AppStateContext";
import { LIWA_SPARE_MATCH } from "@/lib/farms";
import { buildWaMeLink, formatBrokenValveSosMessage } from "@/lib/messages";

const SIMPLE_ZONES = [
  { id: "Zone A", label: "Zone A", arabic: "المنطقة أ" },
  { id: "Zone B", label: "Zone B", arabic: "المنطقة ب" },
  { id: "Main Borehole", label: "Main Borehole", arabic: "البئر الرئيسي" },
];

export default function SosPage() {
  const {
    activeFarm,
    language,
    testWhatsAppNumber,
    valveStatus,
    spareMatch,
    sosHistory,
    triggerValveSos,
    resolveValveSos,
  } = useAppState();

  const [selectedZone, setSelectedZone] = useState<string>(SIMPLE_ZONES[1].id);
  const activeSos = sosHistory.find((s) => s.status === "active");
  const matchedSupplier = spareMatch ?? LIWA_SPARE_MATCH;

  const sosWhatsAppUrl = useMemo(() => {
    const sosMsg = formatBrokenValveSosMessage({
      farmName: activeFarm.name,
      zone: selectedZone,
      language,
    });
    return buildWaMeLink(sosMsg.text, testWhatsAppNumber);
  }, [activeFarm.name, selectedZone, language, testWhatsAppNumber]);

  function handleDemoSpareMatch() {
    triggerValveSos({
      zone: selectedZone,
      issue: 'Broken 2" PVC Valve — urgent leak',
      match: LIWA_SPARE_MATCH,
    });
  }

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
          Tap where the leak is and send an emergency message to find a spare part in Liwa.
        </p>
      </div>

      {/* High-Contrast, Calm SOS Card */}
      <section className="emblem-card p-5 sm:p-6 space-y-6 emblem-stage-enter">
        {/* Step 1: Simple Zone Selector */}
        <div className="space-y-3">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            1. Choose where the valve broke
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SIMPLE_ZONES.map((z) => {
              const active = selectedZone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  data-active={active ? "true" : undefined}
                  onClick={() => setSelectedZone(z.id)}
                  className="dwl-btn dwl-btn-ghost dwl-btn-lg !min-h-[54px] !flex-col !gap-0.5"
                >
                  <span className="text-base font-semibold">{z.label}</span>
                  <span
                    dir="rtl"
                    className={`font-arabic text-xs ${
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

        {/* Step 2: Big Unmistakable SOS Button + Demo Button */}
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
            onClick={handleDemoSpareMatch}
            className="dwl-btn dwl-btn-secondary dwl-btn-lg w-full !min-h-[52px]"
          >
            <Wrench className="w-5 h-5 text-[#C2410C] dark:text-[#F97316] shrink-0" />
            <span>Test Liwa Spare-Part Match (Demo)</span>
          </button>
        </div>
      </section>

      {/* Active Alert Card showing Nearest Liwa Supplier Match */}
      {valveStatus === "sos" ? (
        <section className="rounded-2xl border-2 border-[#C2410C]/55 dark:border-[#F97316]/55 bg-[#FFF7ED] dark:bg-[#2A150B] p-5 sm:p-6 space-y-5 emblem-stage-enter">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-lg font-bold text-[#C2410C] dark:text-[#F97316]">
              <AlertOctagon className="w-5 h-5 shrink-0" />
              <span>{activeSos?.zone ?? selectedZone} — Help Found</span>
            </div>
            <EmblemChip variant="sos">
              ETA {matchedSupplier.etaMinutes} min
            </EmblemChip>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] p-4 space-y-3 text-base">
            <div>
              <p className="text-sm text-[var(--ink-muted)]">Nearest Liwa Shop</p>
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
              <p className="text-sm text-[var(--ink-muted)]">Replacement Part</p>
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
        </section>
      ) : (
        <section className="emblem-card p-5 sm:p-6 flex items-center gap-3.5 text-base text-[var(--ink-secondary)]">
          <ShieldCheck className="w-6 h-6 text-[#157347] dark:text-[#34D399] shrink-0" />
          <span>
            All valves on <strong className="text-[var(--ink-primary)]">{activeFarm.shortName}</strong>{" "}
            are working normally.
          </span>
        </section>
      )}
    </div>
  );
}
