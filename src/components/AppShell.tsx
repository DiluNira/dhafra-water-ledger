"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertOctagon } from "lucide-react";
import CinematicLoader from "./CinematicLoader";
import { DashboardHeader } from "./DashboardHeader";
import { MobileBottomNav } from "./MobileBottomNav";
import { MOTION_EASE } from "./MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";

function isRouteActive(pathname: string, href: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (href === "/") return normalized === "/";
  return normalized === href || normalized.startsWith(`${href}/`);
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { weather, activeFarm, valveStatus } = useAppState();
  const isOverview = isRouteActive(pathname, "/");
  const showGlobalSosBanner =
    valveStatus === "sos" && !isRouteActive(pathname, "/sos");

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-transparent text-[var(--ink-primary)] overflow-x-clip">
        {/* Instant, non-blocking top hairline cerulean-gold progress shimmer bar (~550ms) */}
        <CinematicLoader et0={weather.et0} />

        {/* Sleek Top Horizontal Header (Desktop 6-item Nav + Compact Mobile Header) */}
        <DashboardHeader />
        <div aria-hidden="true" className="falaj-ribbon shrink-0" />

        {/* Centered Container: max-w-5xl for the 5/7 Hydrological Atelier Grid on /, max-w-3xl on sub-pages */}
        <main
          className={`mx-auto w-full flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-14 ${
            isOverview ? "max-w-5xl" : "max-w-3xl"
          }`}
        >
          {/* Calm Global SOS Strip with 8px pulsing beacon dot & smooth AnimatePresence exit */}
          <AnimatePresence initial={false}>
            {showGlobalSosBanner && (
              <motion.div
                key="global-sos-banner"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.24, ease: MOTION_EASE }}
                className="mb-6 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C2410C]/45 bg-[#FFF7ED] p-4 dark:border-[#F97316]/50 dark:bg-[#2A150B]">
                  <div className="flex items-center gap-3 text-sm font-semibold text-[#9A3412] dark:text-[#FDBA74] sm:text-base">
                    <span
                      aria-hidden="true"
                      className="relative flex h-2 w-2 shrink-0"
                    >
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C2410C] opacity-75 dark:bg-[#F97316]" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C2410C] dark:bg-[#F97316]" />
                    </span>
                    <AlertOctagon className="h-5 w-5 shrink-0 text-[#C2410C] dark:text-[#F97316]" />
                    <span>
                      Broken Valve SOS Active on {activeFarm.shortName}
                    </span>
                  </div>
                  <Link
                    href="/sos"
                    className="dwl-btn dwl-btn-sos !min-h-[44px] shrink-0 !text-sm"
                  >
                    Open SOS
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {children}
        </main>

        {/* Sticky 5-Tab Mobile Bottom Navigation */}
        <MobileBottomNav />
      </div>
    </MotionConfig>
  );
}
