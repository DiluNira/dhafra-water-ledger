"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertOctagon,
  BarChart3,
  Camera,
  Home,
  MessageSquare,
} from "lucide-react";
import { useAppState } from "@/context/AppStateContext";

interface MobileNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const MOBILE_NAV: MobileNavItem[] = [
  { href: "/", label: "Today", icon: Home },
  { href: "/ledger", label: "Savings", icon: BarChart3 },
  { href: "/meter", label: "Meter", icon: Camera },
  { href: "/sos", label: "SOS", icon: AlertOctagon },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageSquare },
];

function isRouteActive(pathname: string, href: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (href === "/") return normalized === "/";
  return normalized === href || normalized.startsWith(`${href}/`);
}

export function MobileBottomNav() {
  const pathname = usePathname() || "/";
  const { valveStatus } = useAppState();

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--hairline)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-1.5 py-2">
        {MOBILE_NAV.map(({ href, label, icon: Icon }) => {
          const active = isRouteActive(pathname, href);
          const showSosDot = href === "/sos" && valveStatus === "sos";

          return (
            <Link
              key={href}
              href={href}
              data-active={active ? "true" : undefined}
              className={`dwl-btn dwl-btn-ghost relative !min-h-[56px] !flex-col !gap-1 !px-1 !py-1.5 !text-[11px] ${
                active ? "" : "!border-transparent !bg-transparent"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 h-[2.5px] w-7 rounded-full bg-[#C4A47C] dark:bg-[#DEC298]"
                />
              )}
              <span className="relative">
                <Icon
                  className={`h-5 w-5 ${active ? "text-[#DEC298]" : ""}`}
                  strokeWidth={active ? 2.1 : 1.75}
                />
                {showSosDot && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C2410C] dark:bg-[#F97316] px-1 font-mono-tabular text-[10px] font-semibold text-white">
                    !
                  </span>
                )}
              </span>
              <span className="truncate font-medium leading-none">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
