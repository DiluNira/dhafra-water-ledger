"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Info,
  MapPin,
  Plus,
  Trees,
  X,
} from "lucide-react";
import { EmblemChip } from "./EmblemUI";
import {
  PageTransition,
  SlidingTabPill,
  StaggerItem,
  StaggerList,
} from "./MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";
import {
  IRRIGATION_MODES,
  IrrigationMode,
  SalinityTier,
  WorkerLanguage,
} from "@/lib/irrigation";

export default function FarmsPage() {
  const {
    authUser,
    operationalFarms,
    testerFarms,
    activeFarm,
    isLocalDemoMode,
    selectFarm,
    createFarm,
  } = useAppState();
  const [showAddForm, setShowAddForm] = useState(false);
  const [shortName, setShortName] = useState("");
  const [region, setRegion] = useState("Liwa Oasis, Al Dhafra");
  const [palmCount, setPalmCount] = useState("250");
  const [mode, setMode] = useState<IrrigationMode>("drip");
  const [salinity, setSalinity] = useState<SalinityTier>("medium");
  const [language, setLanguage] = useState<WorkerLanguage>("ur");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [demoFeedback, setDemoFeedback] = useState<string | null>(null);

  async function handleAddFarm(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setDemoFeedback(null);
    const parsedPalms = Number.parseInt(palmCount, 10);
    if (!shortName.trim() || !Number.isFinite(parsedPalms) || parsedPalms < 1) {
      setFormError("Please enter a farm name and valid palm count.");
      return;
    }
    setSaving(true);
    const result = await createFarm({
      shortName: shortName.trim(),
      region: region.trim() || "Liwa, Al Dhafra",
      palmCount: parsedPalms,
      mode,
      salinity,
      language,
    });
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error || "Could not save farm.");
      return;
    }
    if (result.localOnly) {
      setDemoFeedback(
        "Added in Interactive Demo Mode (Local Only — sign in to save to Neon)."
      );
    }
    setShortName("");
    setPalmCount("250");
    setShowAddForm(false);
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
            My Farms
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            مزارعي
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-base text-[var(--ink-secondary)]">
            Tap an Al Dhafra date palm farm below to switch your daily water
            schedule.
          </p>
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setFormError(null);
            }}
            className="dwl-btn dwl-btn-secondary !min-h-[44px] !text-sm shrink-0"
          >
            {showAddForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Add Farm</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Segmented Farm Selector Pills with SlidingTabPill */}
      {operationalFarms.length > 1 && (
        <div
          role="tablist"
          aria-label="Quick farm selector"
          className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1.5"
        >
          {operationalFarms.map((farm) => {
            const isActive = farm.id === activeFarm.id;
            return (
              <button
                key={farm.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => selectFarm(farm.id)}
                className={`relative flex-1 min-w-[120px] min-h-[40px] rounded-xl px-3 py-1.5 text-xs sm:text-sm font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                  isActive
                    ? "text-[#F3F6F4]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {isActive && (
                  <SlidingTabPill
                    layoutId="farms-segmented-pill"
                    className="bg-[var(--primary)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.28)]"
                  />
                )}
                <span className="relative z-10 truncate">{farm.shortName}</span>
              </button>
            );
          })}
        </div>
      )}

      {authUser && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#14362B]/25 bg-[#14362B]/8 px-4 py-2.5 text-xs font-medium text-[#14362B] dark:border-[#DEC298]/30 dark:bg-[#DEC298]/10 dark:text-[#DEC298]">
          <span>
            {authUser.role === "admin"
              ? `Super Admin (${authUser.email || authUser.name}) — viewing and managing all farms.`
              : `Signed in as ${authUser.name} — scoped to your farm account.`}
          </span>
          <Link href="/login" className="font-semibold underline">
            Switch Account
          </Link>
        </div>
      )}

      {isLocalDemoMode && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#1D6FA5]/30 bg-[#1D6FA5]/8 px-4 py-3 text-sm text-[var(--ink-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D6FA5] dark:text-[#2E93D6]" />
          <span>
            <strong className="font-semibold text-[var(--ink-primary)]">
              Interactive Demo Mode (Local Only — sign in to save to Neon).
            </strong>{" "}
            You can add and switch farms locally right now, or{" "}
            <Link
              href="/login"
              className="font-semibold text-[#1D6FA5] dark:text-[#2E93D6] underline"
            >
              sign in
            </Link>{" "}
            to persist changes to Neon Postgres.
          </span>
        </div>
      )}

      {demoFeedback && (
        <div className="rounded-xl border border-[#157347]/35 bg-[#157347]/10 px-4 py-3 text-sm font-medium text-[#157347] dark:text-[#34D399]">
          {demoFeedback}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddFarm}
          className="emblem-card p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Register New Date Farm
            </h2>
            {authUser && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#14362B]/25 bg-[#14362B]/8 px-4 py-2.5 text-xs font-medium text-[#14362B] dark:border-[#DEC298]/30 dark:bg-[#DEC298]/10 dark:text-[#DEC298]">
          <span>
            {authUser.role === "admin"
              ? `Super Admin (${authUser.email || authUser.name}) — viewing and managing all farms.`
              : `Signed in as ${authUser.name} — scoped to your farm account.`}
          </span>
          <Link href="/login" className="font-semibold underline">
            Switch Account
          </Link>
        </div>
      )}

      {isLocalDemoMode && (
              <EmblemChip variant="water">Local Demo Only</EmblemChip>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="new-farm-name"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Farm Name
              </label>
              <input
                id="new-farm-name"
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g. Al Hameli Date Farm"
                className="w-full min-h-[48px] px-3.5 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-farm-region"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Region
              </label>
              <input
                id="new-farm-region"
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full min-h-[48px] px-3.5 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-farm-palms"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Plants / Palms (min 1)
              </label>
              <input
                id="new-farm-palms"
                type="number"
                min={1}
                max={50000}
                required
                value={palmCount}
                onChange={(e) => setPalmCount(e.target.value)}
                className="w-full min-h-[48px] px-3.5 text-base font-mono-tabular rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-farm-mode"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Irrigation Mode
              </label>
              <select
                id="new-farm-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as IrrigationMode)}
                className="w-full min-h-[48px] px-3.5 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)]"
              >
                <option value="drip">Drip</option>
                <option value="bubbler">Bubbler</option>
                <option value="flood">Flood</option>
                <option value="hose">Garden Hose (L/min)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-farm-salinity"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Water Saltiness
              </label>
              <select
                id="new-farm-salinity"
                value={salinity}
                onChange={(e) => setSalinity(e.target.value as SalinityTier)}
                className="w-full min-h-[48px] px-3.5 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)]"
              >
                <option value="tap">Tap water (no salt flush)</option>
                <option value="low">Low (+15% extra water to flush salt)</option>
                <option value="medium">Medium (+30% extra water to flush salt)</option>
                <option value="high">High (+40% extra water to flush salt)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-farm-language"
                className="block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Worker Language
              </label>
              <select
                id="new-farm-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as WorkerLanguage)}
                className="w-full min-h-[48px] px-3.5 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)]"
              >
                <option value="ur">Urdu</option>
                <option value="hi">Hindi</option>
                <option value="ar">Arabic</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          {formError && (
            <p className="text-sm font-medium text-[#C2410C] dark:text-[#FDBA74]">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[52px]"
          >
            <span>
              {saving
                ? "Saving Farm..."
                : isLocalDemoMode
                  ? "Add Farm (Local Demo)"
                  : "Save & Select Farm"}
            </span>
          </button>
        </form>
      )}

      {/* Operational Al Dhafra Date Palm Farms */}
      <section aria-label="Operational Al Dhafra farms">
        <StaggerList className="space-y-4">
          {operationalFarms.map((farm) => {
            const isActive = farm.id === activeFarm.id;
            const modeLabel = IRRIGATION_MODES[farm.mode].label;

            return (
              <StaggerItem key={farm.id}>
                <div
                  className={`emblem-card emblem-card-interactive p-5 sm:p-6 space-y-4 ${
                    isActive
                      ? "!border-[#C4A47C] dark:!border-[#DEC298] ring-1 ring-[#C4A47C]/40 dark:ring-[#DEC298]/40"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h2 className="text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
                        {farm.shortName}
                      </h2>
                      <p className="text-sm sm:text-base text-[var(--ink-secondary)] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                        <span>{farm.location}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                      {farm.dataSource === "real" ? (
                        <EmblemChip variant="emerald">Real Tester</EmblemChip>
                      ) : (
                        <EmblemChip variant="water">Simulated</EmblemChip>
                      )}
                      {isActive && <EmblemChip variant="gold">Active</EmblemChip>}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline-subtle)] p-4 space-y-1.5 text-base">
                    <p className="font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                      <Trees className="w-4 h-4 text-[#157347] dark:text-[#34D399] shrink-0" />
                      <span>
                        {farm.palmCount.toLocaleString()} palms · {modeLabel}
                      </span>
                    </p>
                    <p className="text-sm sm:text-base text-[var(--ink-secondary)] font-mono-tabular">
                      {farm.workerName} ({farm.workerPhone}) · {farm.meterId}
                    </p>
                  </div>

                  {isActive ? (
                    <Link
                      href="/"
                      className="dwl-btn dwl-btn-secondary dwl-btn-lg w-full !min-h-[52px]"
                    >
                      <CheckCircle2 className="w-5 h-5 text-[#157347] dark:text-[#34D399] shrink-0" />
                      <span>Active Farm — View Today&apos;s Schedule</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectFarm(farm.id)}
                      className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[52px]"
                    >
                      <span>Select Farm</span>
                    </button>
                  )}
                </div>
              </StaggerItem>
            );
          })}
        </StaggerList>
      </section>

      {/* Real User Pilot & Usability Log (2 Verified Testers) */}
      {testerFarms.length > 0 && (
        <section
          id="real-pilot-log"
          aria-label="Real User Pilot and Usability Log"
          className="space-y-3 pt-5 border-t border-[var(--hairline)]"
        >
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#157347] dark:text-[#34D399]" />
              <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                Outside Tester Log (2 Testers)
              </h2>
            </div>
            <EmblemChip variant="emerald">data_source: real</EmblemChip>
          </div>
          <p className="text-sm text-[var(--ink-secondary)]">
            Two household gardeners outside our team tried the web demo. They
            are not date farmers, and no Al Dhafra field trials have been done
            yet. Their entries are kept out of the date-palm calculator.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {testerFarms.map((tester) => {
              const isTester1 = tester.id === "tester-balcony-1";
              const plantLabel = isTester1 ? "14 potted plants" : "22 plants";
              const notes = isTester1
                ? "Watering can + basic drip every 2 days. Understood daily allocation & duration; advice to use less water made them rethink usage."
                : "Hose watering every morning (4–5 min). Liked WhatsApp reminder flow; flagged need for tap-water mode & plain-language labels.";

              return (
                <div
                  key={tester.id}
                  className="emblem-card rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {tester.shortName}
                    </p>
                    <EmblemChip variant="emerald">Real Tester</EmblemChip>
                  </div>
                  <p className="text-xs font-mono-tabular font-semibold text-[#157347] dark:text-[#34D399]">
                    {plantLabel} · {tester.meterId}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {notes}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </PageTransition>
  );
}
