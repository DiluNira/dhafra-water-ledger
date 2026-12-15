"use client";

import React from "react";

/**
 * Subtle 8-pointed Rub el Hizb geometric corner accent for KPI cards and panels.
 */
export function RubElHizbCorner({ className = "" }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="5"
        y="5"
        width="14"
        height="14"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <rect
        x="5"
        y="5"
        width="14"
        height="14"
        transform="rotate(45 12 12)"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

/**
 * Framed KPI card with Desert Gold / Champagne Gold border and corner diamond accents.
 */
export function EmblemKpiCard({
  label,
  value,
  sublabel,
  footerLeft,
  footerRight,
  tone = "default",
  stagger = 0,
}: {
  label: string;
  value: React.ReactNode;
  sublabel: React.ReactNode;
  footerLeft: React.ReactNode;
  footerRight?: React.ReactNode;
  tone?: "default" | "water" | "sos" | "emerald";
  stagger?: number;
}) {
  const toneBorder =
    tone === "sos"
      ? "border-[#C2410C]/45 dark:border-[#F97316]/45 bg-[#FFF7ED] dark:bg-[#23140E]"
      : "emblem-card";

  const accentColor =
    tone === "sos"
      ? "text-[#C2410C] dark:text-[#F97316]"
      : tone === "water"
        ? "text-[#1D6FA5] dark:text-[#2E93D6]"
        : tone === "emerald"
          ? "text-[#14362B] dark:text-[#DEC298]"
          : "text-[#C4A47C] dark:text-[#DEC298]";

  return (
    <div
      style={{ ["--stagger-idx" as string]: stagger }}
      className={`relative rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-transform duration-150 hover:-translate-y-0.5 emblem-stage-enter ${toneBorder}`}
    >
      {/* Subtle geometric corner diamonds */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-2.5 opacity-60"
      >
        <RubElHizbCorner className={`w-4 h-4 ${accentColor}`} />
      </span>

      <div className="pr-5">
        <p className="text-xs font-medium tracking-wide uppercase text-[var(--ink-muted)]">
          {label}
        </p>
        <div className="mt-2">{value}</div>
        <div className="text-xs text-[var(--ink-secondary)] mt-1.5">
          {sublabel}
        </div>
      </div>

      <div className="pt-3 border-t border-[var(--hairline-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
        <span className="truncate">{footerLeft}</span>
        {footerRight && <span className="shrink-0">{footerRight}</span>}
      </div>
    </div>
  );
}

/**
 * Geometric badge chip with a small rotated diamond indicator.
 */
export function EmblemChip({
  children,
  variant = "gold",
  className = "",
}: {
  children: React.ReactNode;
  variant?: "gold" | "water" | "emerald" | "sos";
  className?: string;
}) {
  const styles = {
    gold: "bg-[#C4A47C]/15 dark:bg-[#DEC298]/15 text-[#7A5B34] dark:text-[#DEC298] border-[#C4A47C]/45 dark:border-[#DEC298]/35",
    water:
      "bg-[#1D6FA5]/12 dark:bg-[#2E93D6]/18 text-[#1D6FA5] dark:text-[#7CC4F5] border-[#1D6FA5]/30 dark:border-[#2E93D6]/35",
    emerald:
      "bg-[#14362B]/10 dark:bg-[#184A3B]/45 text-[#14362B] dark:text-[#D1FAE5] border-[#14362B]/25 dark:border-[#34D399]/30",
    sos: "bg-[#C2410C]/12 dark:bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74] border-[#C2410C]/35 dark:border-[#F97316]/40",
  }[variant];

  const dotStyles = {
    gold: "bg-[#C4A47C] dark:bg-[#DEC298]",
    water: "bg-[#1D6FA5] dark:bg-[#2E93D6]",
    emerald: "bg-[#157347] dark:bg-[#34D399]",
    sos: "bg-[#C2410C] dark:bg-[#F97316]",
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium leading-none ${styles} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rotate-45 shrink-0 ${dotStyles}`}
      />
      <span>{children}</span>
    </span>
  );
}
