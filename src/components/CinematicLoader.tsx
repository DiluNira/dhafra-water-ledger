"use client";

import { useEffect, useState } from "react";
import BrandMark from "./BrandMark";

interface CinematicLoaderProps {
  et0: number;
}

/**
 * Automatic emblem-branded reload splash animation (~850ms).
 * Plays automatically on every full browser page load/reload.
 * Intentionally provides NO manual reload or replay button.
 */
export default function CinematicLoader({ et0 }: CinematicLoaderProps) {
  const [phase, setPhase] = useState<"running" | "exiting" | "done">("running");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      const immediate = window.setTimeout(() => setPhase("done"), 0);
      return () => window.clearTimeout(immediate);
    }

    let rafId = 0;
    let exitTimer = 0;
    let doneTimer = 0;
    const start = performance.now();
    const duration = 850;

    const frame = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      setProgress(eased);

      if (raw < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        exitTimer = window.setTimeout(() => {
          setPhase("exiting");
          doneTimer = window.setTimeout(() => {
            setPhase("done");
          }, 320);
        }, 40);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      role="status"
      aria-label="Loading Dhafra Water Ledger"
      style={{
        opacity: phase === "exiting" ? 0 : 1,
        transform: phase === "exiting" ? "scale(1.02)" : "scale(1)",
        transition:
          "opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8F9FA] dark:bg-[#0B1512] text-[#14221D] dark:text-[#F3F6F4] px-6 select-none pointer-events-auto"
    >
      {/* Centered Rub el Hizb rotating gold ring + active Light/Dark logo */}
      <div className="relative flex items-center justify-center w-44 h-44">
        {/* Outer rotating 8-pointed Rub el Hizb gold ring */}
        <svg
          viewBox="0 0 180 180"
          className="absolute inset-0 w-full h-full text-[#C4A47C] dark:text-[#DEC298] rub-spin-slow"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="32"
            y="32"
            width="116"
            height="116"
            rx="6"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeOpacity="0.85"
          />
          <rect
            x="32"
            y="32"
            width="116"
            height="116"
            rx="6"
            transform="rotate(45 90 90)"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeOpacity="0.85"
          />
          <circle
            cx="90"
            cy="90"
            r="82"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
            strokeOpacity="0.55"
          />
        </svg>

        {/* Inner counter-rotating subtle cerulean water ring */}
        <svg
          viewBox="0 0 180 180"
          className="absolute inset-0 w-full h-full text-[#1D6FA5] dark:text-[#2E93D6] rub-spin-reverse"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="90"
            cy="90"
            r="64"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="24 14"
            strokeOpacity="0.5"
          />
        </svg>

        {/* Active Light/Dark Logo */}
        <div className="relative z-10 w-24 h-24 rounded-2xl bg-[#FFFFFF] dark:bg-[#12211C] border border-[#C4A47C]/50 dark:border-[#DEC298]/40 shadow-md flex items-center justify-center p-2.5 rub-pulse">
          <BrandMark size={76} />
        </div>
      </div>

      {/* Brand Wordmark */}
      <div className="mt-6 text-center space-y-1">
        <p className="text-lg font-semibold tracking-tight text-[#14362B] dark:text-[#F3F6F4]">
          Dhafra Water Ledger
        </p>
        <p
          dir="rtl"
          className="font-arabic text-sm text-[#9F7C50] dark:text-[#DEC298]"
        >
          سجل مياه الظفرة
        </p>
      </div>

      {/* Cerulean Water-Wave Progress Bar */}
      <div className="mt-6 w-60 max-w-full space-y-2">
        <div className="relative h-2.5 w-full rounded-full overflow-hidden bg-[#14362B]/10 dark:bg-[#184A3B]/45 border border-[#C4A47C]/40 dark:border-[#DEC298]/30">
          <div
            className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#14362B] via-[#1D6FA5] to-[#2E93D6] dark:from-[#184A3B] dark:via-[#2E93D6] dark:to-[#DEC298]"
            style={{ width: `${Math.max(8, Math.round(progress * 100))}%` }}
          >
            {/* Animated wave crest overlay */}
            <svg
              viewBox="0 0 120 12"
              preserveAspectRatio="none"
              className="absolute inset-0 w-[200%] h-full opacity-45 water-wave-slide"
              aria-hidden="true"
            >
              <path
                d="M0 6 Q 15 1, 30 6 T 60 6 T 90 6 T 120 6 V 12 H 0 Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#697D75] dark:text-[#82978D]">
          <span>Liwa ET0 {et0.toFixed(1)} mm/d</span>
          <span>{Math.round(progress * 100)}%</span>
        </div>
      </div>
    </div>
  );
}
