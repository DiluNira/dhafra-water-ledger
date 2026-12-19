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
  Moon,
  Sun,
  Trees,
  User,
} from "lucide-react";
import BrandMark from "./BrandMark";
import { SlidingTabPill } from "./MotionPrimitives";
import { useAppState } from "@/context/AppStateContext";

interface DesktopNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const DESKTOP_NAV_ITEMS: DesktopNavItem[] = [
  { href: "/", label: "Today", icon: Home },
  { href: "/ledger", label: "Savings", icon: BarChart3 },
  { href: "/meter", label: "Meter", icon: Camera },
  { href: "/sos", label: "SOS", icon: AlertOctagon },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageSquare },
  { href: "/farms", label: "Farms", icon: Trees },
];

function isRouteActive(pathname: string, href: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (href === "/") return normalized === "/";
  return normalized === href || normalized.startsWith(`${href}/`);
}

export function DashboardHeader() {
  const pathname = usePathname() || "/";
  const {
    theme,
    toggleTheme,
    authUser,
    operationalFarms,
    activeFarm,
    valveStatus,
    selectFarm,
  } = useAppState();

  const isHome = isRouteActive(pathname, "/");
  const isLoginActive = isRouteActive(pathname, "/login");

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--surface)]/95 backdrop-blur-md">
      {/* Subtle top Deep Palm Forest · Desert Gold · Cerulean Water heritage accent line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#14362B] via-[#C4A47C] to-[#1D6FA5] dark:from-[#184A3B] dark:via-[#DEC298] dark:to-[#2E93D6]" />

      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          {/* Logo + Wordmark */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none"
          >
            <BrandMark size={36} />
            <div className="shrink-0">
              <div className="flex items-baseline gap-1.5">
                <span className="whitespace-nowrap shrink-0 text-base sm:text-lg font-semibold tracking-tight text-[#14362B] dark:text-[#F3F6F4]">
                  Dhafra Water Ledger
                </span>
                <span
                  lang="ar"
                  dir="rtl"
                  className="hidden whitespace-nowrap font-arabic text-xs lg:text-sm font-semibold text-[#9F7C50] dark:text-[#DEC298] xl:inline"
                >
                  سجل مياه الظفرة
                </span>
              </div>
            </div>
          </Link>

          {/* Desktop Horizontal Navigation (6 calm items with Framer Motion SlidingTabPill) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-1 md:flex"
          >
            {DESKTOP_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isRouteActive(pathname, href);
              const showSosBadge = href === "/sos" && valveStatus === "sos";

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                    active
                      ? "text-[#F3F6F4]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {active && (
                    <SlidingTabPill
                      layoutId="desktop-nav-pill"
                      className="bg-[var(--primary)] border border-[var(--gold)] shadow-[inset_0_0_0_1px_rgba(222,194,152,0.28)]"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 ${
                      active
                        ? "text-[#DEC298]"
                        : showSosBadge
                          ? "text-[#C2410C] dark:text-[#F97316]"
                          : ""
                    }`}
                    strokeWidth={1.75}
                  />
                  <span className="relative z-10">{label}</span>
                  {showSosBadge && (
                    <span className="relative z-10 ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C2410C] dark:bg-[#F97316] px-1.5 font-mono-tabular text-[10px] font-semibold text-white">
                      !
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Operational Date-Farm Selector (hidden on / where masthead switcher lives) + Account + Theme */}
          <div className="flex shrink-0 items-center gap-2">
            {!isHome && (
              <div className="relative flex items-center">
                <Trees
                  className="pointer-events-none absolute left-3 h-4 w-4 text-[#14362B] dark:text-[#DEC298]"
                  strokeWidth={1.75}
                />
                <label htmlFor="header-farm-select" className="sr-only">
                  Select farm
                </label>
                <select
                  id="header-farm-select"
                  value={activeFarm.id}
                  onChange={(e) => selectFarm(e.target.value)}
                  className="h-11 max-w-[136px] truncate rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] pl-9 pr-7 text-sm font-medium text-[var(--ink-primary)] transition-transform duration-150 hover:border-[var(--gold)] cursor-pointer sm:max-w-[200px]"
                >
                  {operationalFarms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.shortName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link
              href="/login"
              aria-label={
                authUser
                  ? `Account: ${authUser.name}`
                  : "Sign in to Dhafra Water Ledger"
              }
              title={
                authUser ? `${authUser.name} (${authUser.role})` : "Sign in"
              }
              className={`dwl-btn relative !min-h-[44px] h-11 w-11 shrink-0 !p-0 ${
                isLoginActive ? "dwl-btn-primary" : "dwl-btn-secondary"
              }`}
            >
              <User
                className={`h-5 w-5 ${
                  isLoginActive
                    ? "text-[#DEC298]"
                    : "text-[#14362B] dark:text-[#DEC298]"
                }`}
                strokeWidth={1.75}
              />
              {authUser && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] bg-[#157347] dark:bg-[#34D399]"
                />
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              className="dwl-btn dwl-btn-secondary !min-h-[44px] h-11 w-11 shrink-0 !p-0"
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5 text-[#DEC298]" strokeWidth={1.75} />
              ) : (
                <Moon className="h-5 w-5 text-[#14362B]" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
