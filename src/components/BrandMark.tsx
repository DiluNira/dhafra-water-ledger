"use client";

interface BrandMarkProps {
  /**
   * Optional path to a custom logo placed in `public/logos/` (e.g. "/logos/logo-mark.svg").
   */
  src?: string;
  size?: number;
  className?: string;
}

/**
 * Architectural Oasis Teal mark (aquifer level + date palm crown lines).
 * Supports drop-in replacement via `src` once custom logos are added to `public/logos/`.
 */
export default function BrandMark({
  src,
  size = 32,
  className = "",
}: BrandMarkProps) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt="Dhafra Water Ledger"
        width={size}
        height={size}
        className={`object-contain shrink-0 ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="7"
        fill="#0f4c5c"
      />
      {/* Stem & palm crown geometry */}
      <path
        d="M16 21.5V12.5"
        stroke="#f6f5f1"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M16 12.5C13.5 9.8 10.6 9.4 8.5 10.4"
        stroke="#f6f5f1"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M16 12.5C18.5 9.8 21.4 9.4 23.5 10.4"
        stroke="#f6f5f1"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M16 12.2C14.3 8.9 12.2 7.5 10.2 7.5"
        stroke="#f6f5f1"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M16 12.2C17.7 8.9 19.8 7.5 21.8 7.5"
        stroke="#f6f5f1"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Surveyed aquifer datum lines */}
      <path
        d="M7.5 22.5H24.5"
        stroke="#f6f5f1"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M10.5 25.5H21.5"
        stroke="#a7d4dc"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
