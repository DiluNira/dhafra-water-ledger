"use client";

interface BrandMarkProps {
  size?: number;
  className?: string;
  forceVariant?: "light" | "dark";
}

/**
 * Renders the finalized Dhafra Water Ledger PNG emblem:
 * - Light Mode PNG in light mode
 * - Dark Mode PNG in dark mode
 * Uses CSS dark: switching to avoid any hydration mismatch or flash.
 */
export default function BrandMark({
  size = 36,
  className = "",
  forceVariant,
}: BrandMarkProps) {
  if (forceVariant === "light") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/logos/dhafra-water-ledger-logo-light.png"
        alt="Dhafra Water Ledger emblem"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 select-none ${className}`}
      />
    );
  }

  if (forceVariant === "dark") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/logos/dhafra-water-ledger-logo-dark.png"
        alt="Dhafra Water Ledger emblem"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 select-none ${className}`}
      />
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/dhafra-water-ledger-logo-light.png"
        alt="Dhafra Water Ledger emblem"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="block dark:hidden object-contain"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/dhafra-water-ledger-logo-dark.png"
        alt="Dhafra Water Ledger emblem"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="hidden dark:block object-contain"
      />
    </span>
  );
}
