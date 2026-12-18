"use client";

interface BrandMarkProps {
  size?: number;
  className?: string;
  forceVariant?: "light" | "dark";
}

/**
 * Renders the finalized Dhafra Water Ledger emblem with WebP + PNG fallback:
 * - Light Mode emblem in light mode
 * - Dark Mode emblem in dark mode
 * Uses CSS dark: switching to avoid any hydration mismatch or flash.
 */
export default function BrandMark({
  size = 36,
  className = "",
  forceVariant,
}: BrandMarkProps) {
  if (forceVariant === "light") {
    return (
      <picture
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 select-none ${className}`}
      >
        <source srcSet="/logos/dhafra-water-ledger-logo-light.webp" type="image/webp" />
        <img
          src="/logos/dhafra-water-ledger-logo-light.png"
          alt="Dhafra Water Ledger emblem"
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="object-contain"
        />
      </picture>
    );
  }

  if (forceVariant === "dark") {
    return (
      <picture
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 select-none ${className}`}
      >
        <source srcSet="/logos/dhafra-water-ledger-logo-dark.webp" type="image/webp" />
        <img
          src="/logos/dhafra-water-ledger-logo-dark.png"
          alt="Dhafra Water Ledger emblem"
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="object-contain"
        />
      </picture>
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <picture className="block dark:hidden">
        <source srcSet="/logos/dhafra-water-ledger-logo-light.webp" type="image/webp" />
        <img
          src="/logos/dhafra-water-ledger-logo-light.png"
          alt="Dhafra Water Ledger emblem"
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="object-contain"
        />
      </picture>
      <picture className="hidden dark:block">
        <source srcSet="/logos/dhafra-water-ledger-logo-dark.webp" type="image/webp" />
        <img
          src="/logos/dhafra-water-ledger-logo-dark.png"
          alt="Dhafra Water Ledger emblem"
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="object-contain"
        />
      </picture>
    </span>
  );
}
