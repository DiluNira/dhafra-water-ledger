"use client";

import { useEffect, useState } from "react";
import BrandMark from "./BrandMark";

interface CinematicLoaderProps {
  et0: number;
  runtimeMinutes: number;
}

/**
 * Shot-One opening hydrological calibration curtain:
 * draws a 1px Liwa borehole-to-palm schematic and rolls ET0 + valve schedule
 * before cutting upward via a smooth clip-path shutter wipe.
 */
export default function CinematicLoader({
  et0,
  runtimeMinutes,
}: CinematicLoaderProps) {
  const [phase, setPhase] = useState<"running" | "exiting" | "done">("running");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let exitTimer = 0;
    let doneTimer = 0;
    const start = performance.now();
    const duration = 900;

    const frame = (now: number) => {
      if (reduced) {
        setPhase("done");
        return;
      }
      const raw = Math.min(1, (now - start) / duration);
      // Cubic ease-out progression
      const eased = 1 - Math.pow(1 - raw, 3);
      setProgress(eased);

      if (raw < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        exitTimer = window.setTimeout(() => {
          setPhase("exiting");
          doneTimer = window.setTimeout(() => {
            setPhase("done");
          }, 420);
        }, 120);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " ") {
        setPhase("exiting");
        doneTimer = window.setTimeout(() => setPhase("done"), 360);
      }
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  if (phase === "done") return null;

  const displayEt0 = (et0 * progress).toFixed(2);
  const displayRuntime = Math.round(runtimeMinutes * progress);
  const fillScale = Math.max(0.06, progress);

  function handleSkip() {
    setPhase("exiting");
    window.setTimeout(() => setPhase("done"), 360);
  }

  return (
    <div
      role="status"
      aria-label="Calibrating Liwa hydrological ledger"
      onClick={handleSkip}
      style={{
        clipPath:
          phase === "exiting" ? "inset(0 0 100% 0)" : "inset(0 0 0% 0)",
        transition: "clip-path 420ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className="fixed inset-0 z-50 bg-[#f6f5f1] text-[#171715] flex flex-col justify-between p-6 sm:p-10 cursor-pointer select-none"
    >
      {/* Top corner instrument strip */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandMark size={28} />
          <div>
            <p className="text-sm font-medium text-[#171715]">
              Dhafra Water Ledger
            </p>
            <p className="text-xs text-[#736f67] font-mono-tabular">
              23.13°N 53.78°E · Liwa Oasis
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSkip();
          }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[rgba(23,23,21,0.12)] bg-white text-xs text-[#52504a] hover:text-[#171715] transition-colors cursor-pointer"
        >
          <span>Skip</span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono-tabular bg-[#efede7] rounded-sm text-[#52504a]">
            Esc
          </kbd>
        </button>
      </div>

      {/* Centerpiece: 1px Borehole-to-Palm Schematic & Calibration Counter */}
      <div className="max-w-xl w-full mx-auto space-y-6">
        <div className="rounded-2xl bg-white border border-[rgba(23,23,21,0.09)] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between text-xs text-[#736f67] font-mono-tabular mb-4">
            <span>FAO-56 AQUIFER CALIBRATION</span>
            <span>{Math.round(progress * 100)}%</span>
          </div>

          {/* 1px Architectural Schematic */}
          <svg
            viewBox="0 0 420 96"
            className="w-full h-24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Ground datum */}
            <line
              x1="12"
              y1="62"
              x2="408"
              y2="62"
              stroke="rgba(23,23,21,0.16)"
              strokeWidth="1"
            />
            {/* Subsurface borehole shaft */}
            <rect
              x="44"
              y="36"
              width="24"
              height="48"
              stroke="#0f4c5c"
              strokeWidth="1.2"
              rx="2"
            />
            {/* Rising water column inside borehole */}
            <rect
              x="46"
              y="40"
              width="20"
              height="42"
              fill="#0f4c5c"
              opacity="0.16"
            />
            <line
              x1="46"
              y1={80 - progress * 36}
              x2="66"
              y2={80 - progress * 36}
              stroke="#0f4c5c"
              strokeWidth="1.8"
            />
            {/* Lateral drip mainline */}
            <path
              d="M68 54 H348"
              stroke="#0f4c5c"
              strokeWidth="1.4"
              className="cinema-stroke-draw"
            />
            {/* Three date palm root markers */}
            {[160, 246, 332].map((cx) => (
              <g key={cx}>
                <line
                  x1={cx}
                  y1="62"
                  x2={cx}
                  y2="24"
                  stroke="#171715"
                  strokeWidth="1.3"
                  className="cinema-stroke-draw"
                />
                <path
                  d={`M${cx} 24 C${cx - 10} 15, ${cx - 18} 16, ${cx - 22} 21 M${cx} 24 C${cx + 10} 15, ${cx + 18} 16, ${cx + 22} 21 M${cx} 23 C${cx - 6} 12, ${cx - 12} 10, ${cx - 16} 12 M${cx} 23 C${cx + 6} 12, ${cx + 12} 10, ${cx + 16} 12`}
                  stroke="#0f4c5c"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  className="cinema-stroke-draw"
                />
                <circle cx={cx} cy="54" r="2.5" fill="#0f4c5c" />
              </g>
            ))}
          </svg>

          {/* Calibration Progress Hairline */}
          <div className="h-1 w-full bg-[#efede7] rounded-full overflow-hidden mt-3">
            <div
              className="h-full bg-[#0f4c5c] origin-left"
              style={{ transform: `scaleX(${fillScale})` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 mt-4 border-t border-[rgba(23,23,21,0.08)]">
            <div>
              <p className="text-xs text-[#736f67]">Liwa reference ET0</p>
              <p className="text-xl font-medium text-[#171715] font-mono-tabular mt-0.5">
                {displayEt0} mm/d
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#736f67]">06:00 valve schedule</p>
              <p className="text-xl font-medium text-[#0f4c5c] font-mono-tabular mt-0.5">
                {displayRuntime} min
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom coordinate stamp */}
      <div className="flex items-center justify-between text-xs text-[#736f67] font-mono-tabular">
        <span>Al Dhafra · 7,513 date palm farms</span>
        <span>Open-Meteo FAO-56 live telemetry</span>
      </div>
    </div>
  );
}
