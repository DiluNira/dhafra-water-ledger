"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertOctagon } from "lucide-react";
import CinematicLoader from "./CinematicLoader";
import { DashboardHeader } from "./DashboardHeader";
import { MobileBottomNav } from "./MobileBottomNav";
import { useAppState } from "@/context/AppStateContext";

function isRouteActive(pathname: string, href: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (href === "/") return normalized === "/";
  return normalized === href || normalized.startsWith(`${href}/`);
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { weather, activeFarm, valveStatus } = useAppState();

  return (
    <div className="flex min-h-screen flex-col bg-transparent text-[var(--ink-primary)] overflow-x-clip">
      {/* Automatic Emblem-Branded Page-Reload Splash Animation (~850ms, NO reload button) */}
      <CinematicLoader et0={weather.et0} />

      {/* Sleek Top Horizontal Header (Desktop 6-item Nav + Compact Mobile Header) */}
      <DashboardHeader />

      {/* Centered, Calm Max-Width Container */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-14">
        {/* Calm Global SOS Strip if active and not on /sos */}
        {valveStatus === "sos" && !isRouteActive(pathname, "/sos") && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C2410C]/45 bg-[#FFF7ED] p-4 dark:border-[#F97316]/50 dark:bg-[#2A150B]">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#9A3412] dark:text-[#FDBA74] sm:text-base">
              <AlertOctagon className="h-5 w-5 shrink-0 text-[#C2410C] dark:text-[#F97316]" />
              <span>Broken Valve SOS Active on {activeFarm.shortName}</span>
            </div>
            <Link
              href="/sos"
              className="dwl-btn dwl-btn-sos !min-h-[44px] shrink-0 !text-sm"
            >
              Open SOS
            </Link>
          </div>
        )}

        {children}
      </main>

      {/* Sticky 5-Tab Mobile Bottom Navigation */}
      <MobileBottomNav />
    </div>
  );
}
