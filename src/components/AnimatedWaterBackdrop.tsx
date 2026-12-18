import React from "react";

/**
 * Full-viewport, GPU-accelerated animated water waves backdrop.
 * Matches Min Al Dhafra's 3-band seamless 200%-width parallax architecture:
 *   - Layer 1 (top-[12%], 34s slow drift): upper oasis water contours
 *   - Layer 2 (top-[44%], 24s mid drift): mid-aquifer flowing ripples
 *   - Layer 3 (bottom-0, 16s + 11s counter-drifting waves + gentle swell)
 * Adapts to Light & Dark mode and respects `@media (prefers-reduced-motion: reduce)`.
 */
export default function AnimatedWaterBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle atmospheric oasis radial wash */}
      <div className="absolute inset-0 bg-[radial-gradient(920px_520px_at_88%_-6%,rgba(29,111,165,0.09),transparent_66%),radial-gradient(780px_480px_at_8%_102%,rgba(196,164,124,0.09),transparent_64%)] dark:bg-[radial-gradient(960px_560px_at_88%_-6%,rgba(46,147,214,0.14),transparent_66%),radial-gradient(820px_500px_at_10%_102%,rgba(24,74,59,0.22),transparent_64%)]" />

      {/* Layer 1: Upper oasis water contours (34s seamless drift) */}
      <div className="dwl-wave-band dwl-drift-slow absolute inset-x-0 top-[12%] h-[34vh] w-[200%]">
        <svg
          viewBox="0 0 2880 300"
          preserveAspectRatio="none"
          className="h-full w-full"
          fill="none"
        >
          <path
            d="M0 165 C 240 105, 480 105, 720 165 C 960 225, 1200 225, 1440 165 C 1680 105, 1920 105, 2160 165 C 2400 225, 2640 225, 2880 165 L2880 300 L0 300 Z"
            className="fill-[#1D6FA5]/[0.035] dark:fill-[#2E93D6]/[0.055]"
          />
          <path
            d="M0 165 C 240 105, 480 105, 720 165 C 960 225, 1200 225, 1440 165 C 1680 105, 1920 105, 2160 165 C 2400 225, 2640 225, 2880 165"
            className="stroke-[#1D6FA5]/[0.14] dark:stroke-[#2E93D6]/[0.20]"
            strokeWidth="1.6"
          />
          <path
            d="M0 196 C 240 138, 480 138, 720 196 C 960 254, 1200 254, 1440 196 C 1680 138, 1920 138, 2160 196 C 2400 254, 2640 254, 2880 196"
            className="stroke-[#14362B]/[0.09] dark:stroke-[#DEC298]/[0.12]"
            strokeWidth="1.15"
          />
        </svg>
      </div>

      {/* Layer 2: Mid-aquifer flowing ripples (24s reverse drift) */}
      <div className="dwl-wave-band dwl-drift-mid absolute inset-x-0 top-[44%] h-[38vh] w-[200%]">
        <svg
          viewBox="0 0 2880 340"
          preserveAspectRatio="none"
          className="h-full w-full"
          fill="none"
        >
          <path
            d="M0 160 C 240 225, 480 225, 720 160 C 960 95, 1200 95, 1440 160 C 1680 225, 1920 225, 2160 160 C 2400 95, 2640 95, 2880 160 L2880 340 L0 340 Z"
            className="fill-[#14362B]/[0.03] dark:fill-[#184A3B]/[0.08]"
          />
          <path
            d="M0 160 C 240 225, 480 225, 720 160 C 960 95, 1200 95, 1440 160 C 1680 225, 1920 225, 2160 160 C 2400 95, 2640 95, 2880 160"
            className="stroke-[#1D6FA5]/[0.16] dark:stroke-[#2E93D6]/[0.22]"
            strokeWidth="1.7"
          />
          <path
            d="M0 194 C 240 256, 480 256, 720 194 C 960 132, 1200 132, 1440 194 C 1680 256, 1920 256, 2160 194 C 2400 132, 2640 132, 2880 194"
            className="stroke-[#C4A47C]/[0.13] dark:stroke-[#DEC298]/[0.14]"
            strokeWidth="1.2"
          />
        </svg>
      </div>

      {/* Layer 3: Foreground deep-water parallax waves (16s + 11s with gentle vertical swell) */}
      <div className="dwl-wave-swell absolute inset-x-0 bottom-0 h-[28vh] min-h-[170px] max-h-[300px] w-full">
        <div className="dwl-wave-band dwl-drift-fast absolute inset-0 w-[200%]">
          <svg
            viewBox="0 0 2880 260"
            preserveAspectRatio="none"
            className="h-full w-full"
            fill="none"
          >
            <path
              d="M0 120 C 240 55, 480 55, 720 120 C 960 185, 1200 185, 1440 120 C 1680 55, 1920 55, 2160 120 C 2400 185, 2640 185, 2880 120 L2880 260 L0 260 Z"
              className="fill-[#1D6FA5]/[0.08] dark:fill-[#2E93D6]/[0.13]"
            />
            <path
              d="M0 120 C 240 55, 480 55, 720 120 C 960 185, 1200 185, 1440 120 C 1680 55, 1920 55, 2160 120 C 2400 185, 2640 185, 2880 120"
              className="stroke-[#1D6FA5]/[0.24] dark:stroke-[#2E93D6]/[0.30]"
              strokeWidth="1.8"
            />
          </svg>
        </div>

        <div className="dwl-wave-band dwl-drift-fore absolute inset-0 w-[200%]">
          <svg
            viewBox="0 0 2880 260"
            preserveAspectRatio="none"
            className="h-full w-full"
            fill="none"
          >
            <path
              d="M0 156 C 240 205, 480 205, 720 156 C 960 107, 1200 107, 1440 156 C 1680 205, 1920 205, 2160 156 C 2400 107, 2640 107, 2880 156 L2880 260 L0 260 Z"
              className="fill-[#14362B]/[0.06] dark:fill-[#184A3B]/[0.18]"
            />
            <path
              d="M0 156 C 240 205, 480 205, 720 156 C 960 107, 1200 107, 1440 156 C 1680 205, 1920 205, 2160 156 C 2400 107, 2640 107, 2880 156"
              className="stroke-[#14362B]/[0.18] dark:stroke-[#38BDF8]/[0.24]"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
