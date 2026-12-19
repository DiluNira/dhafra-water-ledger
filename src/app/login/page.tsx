"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { EmblemChip, RubElHizbCorner } from "@/components/EmblemUI";
import TurnstileWidget from "@/components/TurnstileWidget";
import { AuthUser, useAppState } from "@/context/AppStateContext";

type AuthMode = "signin" | "register";
type CredentialTab = "phone" | "email";

const TURNSTILE_SITE_KEY = (
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""
).trim();
const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export default function LoginPage() {
  const router = useRouter();
  const { authUser, databaseMode, setAuthUser, logout } = useAppState();

  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [tab, setTab] = useState<CredentialTab>("phone");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Cloudflare Turnstile + replay-proof fallback challenge & legal consent state
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [challengePrompt, setChallengePrompt] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [challengeAnswer, setChallengeAnswer] = useState("");
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadHumanChallenge = useCallback(async () => {
    if (TURNSTILE_SITE_KEY) return;
    setLoadingChallenge(true);
    setChallengeAnswer("");
    try {
      const res = await fetch("/api/auth/challenge", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        prompt?: string;
        challengeToken?: string;
      };
      if (res.ok && data.ok && data.prompt && data.challengeToken) {
        setChallengePrompt(data.prompt);
        setChallengeToken(data.challengeToken);
      } else {
        setChallengePrompt("");
        setChallengeToken("");
      }
    } catch {
      setChallengePrompt("");
      setChallengeToken("");
    } finally {
      setLoadingChallenge(false);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (authMode === "register") {
      if (tab === "email") {
        if (password.trim().length < 8) {
          setError("Password must be at least 8 characters.");
          return;
        }
        if (password !== confirmPassword) {
          setError("Passwords do not match. Please re-enter to confirm.");
          return;
        }
      }
      if (!acceptedPrivacy) {
        setError(
          "Please review and accept the Privacy Policy before creating an account."
        );
        return;
      }
      if (TURNSTILE_SITE_KEY) {
        if (!turnstileToken) {
          setError(
            "Please complete the Cloudflare Turnstile check to confirm you are a real person."
          );
          return;
        }
      } else if (!challengeToken || !challengeAnswer.trim()) {
        setError(
          "Please solve the human verification question to confirm you are a real person."
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      const endpoint =
        authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const registerExtras =
        authMode === "register"
          ? {
              name,
              turnstileToken: TURNSTILE_SITE_KEY ? turnstileToken : undefined,
              challengeToken: TURNSTILE_SITE_KEY ? undefined : challengeToken,
              challengeAnswer: TURNSTILE_SITE_KEY
                ? undefined
                : challengeAnswer.trim(),
              acceptedPrivacy,
              website: honeypot,
            }
          : {};

      const payload =
        tab === "phone"
          ? { ...registerExtras, phone, pin }
          : { ...registerExtras, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        user?: AuthUser;
      };

      if (!res.ok || !data.ok || !data.user) {
        setError(data.error || "Sign in failed. Please check your details.");
        if (authMode === "register") {
          if (TURNSTILE_SITE_KEY) {
            setTurnstileToken("");
            setTurnstileResetSignal((n) => n + 1);
          } else {
            void loadHumanChallenge();
          }
        }
        return;
      }

      setAuthUser(data.user);
      setSuccessMsg(
        authMode === "register"
          ? `Account created for ${data.user.name}.`
          : `Signed in as ${data.user.name}.`
      );
      setPin("");
      setPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        router.push("/");
      }, 600);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // Strictly gate demo quick-fill: ONLY when explicitly enabled via NEXT_PUBLIC_DEMO_MODE=true,
  // NEVER on live neon_live, NEVER on the Register tab, and NEVER expose Super Admin credentials.
  const showDemoQuickFill =
    IS_DEMO_MODE && databaseMode !== "neon_live" && authMode === "signin";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D6FA5] dark:text-[#2E93D6] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Today</span>
        </Link>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            {authUser ? "Your Account" : "Farm Account"}
          </h1>
          <span
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            حساب المزرعة
          </span>
        </div>
        <p className="text-base text-[var(--ink-secondary)]">
          Sign in with your phone and PIN or email and password to sync farms,
          meter photos, and SOS alerts.
        </p>
      </div>

      {authUser ? (
        <section className="emblem-card relative rounded-3xl p-6 space-y-5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 opacity-60"
          >
            <RubElHizbCorner className="w-5 h-5 text-[#C4A47C] dark:text-[#DEC298]" />
          </span>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#14362B] dark:bg-[#184A3B] text-[#DEC298] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold text-[var(--ink-primary)] truncate">
                {authUser.name}
              </p>
              <p className="text-sm text-[var(--ink-secondary)] font-mono-tabular truncate">
                {authUser.phone || authUser.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <EmblemChip variant="emerald">
              Role: {authUser.role.toUpperCase()}
            </EmblemChip>
            {authUser.role === "admin" && (
              <Link
                href="/setup"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] px-3 py-1 text-xs font-semibold text-[#1D6FA5] hover:underline dark:text-[#2E93D6]"
              >
                <Database className="h-3 w-3" />
                <span>Admin DB Setup</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Link
              href="/"
              className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[52px]"
            >
              <span>Open Today&apos;s Schedule</span>
            </Link>
            <button
              type="button"
              onClick={logout}
              className="dwl-btn dwl-btn-secondary dwl-btn-lg w-full !min-h-[52px]"
            >
              <LogOut className="w-5 h-5" />
              <span>Sign Out</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="emblem-card relative rounded-3xl p-5 sm:p-7 space-y-5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 opacity-55"
          >
            <RubElHizbCorner className="w-5 h-5 text-[#C4A47C] dark:text-[#DEC298]" />
          </span>

          {/* Mode Toggle: Sign In / Create Account */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)]">
            <button
              type="button"
              onClick={() => {
                setAuthMode("signin");
                setError(null);
              }}
              className={`min-h-[46px] rounded-lg text-sm font-semibold transition-colors ${
                authMode === "signin"
                  ? "bg-[#14362B] text-[#FBF9F5] dark:bg-[#DEC298] dark:text-[#0F241D]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setError(null);
                void loadHumanChallenge();
              }}
              className={`min-h-[46px] rounded-lg text-sm font-semibold transition-colors ${
                authMode === "register"
                  ? "bg-[#14362B] text-[#FBF9F5] dark:bg-[#DEC298] dark:text-[#0F241D]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Credential Method Toggle: Phone + PIN vs Email + Password */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab("phone");
                setError(null);
              }}
              className={`dwl-btn flex-1 !min-h-[46px] !text-sm ${
                tab === "phone" ? "dwl-btn-secondary" : "dwl-btn-ghost"
              }`}
            >
              <Phone className="w-4 h-4" />
              <span>Phone + PIN</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("email");
                setError(null);
              }}
              className={`dwl-btn flex-1 !min-h-[46px] !text-sm ${
                tab === "email" ? "dwl-btn-secondary" : "dwl-btn-ghost"
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>Email + Password</span>
            </button>
          </div>

          {/* Non-admin Demo Quick-Fill: strictly gated behind NEXT_PUBLIC_DEMO_MODE=true & non-live DB & Sign In tab */}
          {showDemoQuickFill && (
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Demo Farmer Accounts (Local Preview)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    label: "Al Mazrouei",
                    sub: "Farm owner",
                    email: "almazrouei@dhafra.ae",
                  },
                  {
                    label: "Al Mansoori",
                    sub: "Farm owner",
                    email: "almansoori@dhafra.ae",
                  },
                ].map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setAuthMode("signin");
                      setTab("email");
                      setEmail(acct.email);
                      setPassword("Dhafra2026!");
                      setError(null);
                    }}
                    className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-left transition-colors hover:border-[#C4A47C]"
                  >
                    <span className="block text-xs font-semibold text-[var(--ink-primary)]">
                      {acct.label}
                    </span>
                    <span className="block text-[10px] text-[var(--ink-muted)]">
                      {acct.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Invisible anti-bot honeypot field */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 overflow-hidden opacity-0"
            >
              <label htmlFor="dwl-website-hp">Website</label>
              <input
                id="dwl-website-hp"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {authMode === "register" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-semibold text-[var(--ink-primary)]"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-5 h-5 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[54px] pl-11 pr-4 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                  />
                </div>
              </div>
            )}

            {tab === "phone" ? (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-phone"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    UAE Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-5 h-5 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+971 5X XXX XXXX"
                      className="w-full min-h-[54px] pl-11 pr-4 text-base font-mono-tabular rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-pin"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    PIN (4–6 digits)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-5 h-5 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-pin"
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4,6}"
                      maxLength={6}
                      required
                      value={pin}
                      onChange={(e) =>
                        setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="••••"
                      className="w-full min-h-[54px] pl-11 pr-4 text-xl tracking-[0.35em] font-mono-tabular rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-5 h-5 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full min-h-[54px] pl-11 pr-4 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    {authMode === "register"
                      ? "Password (min 8 characters)"
                      : "Password"}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-5 h-5 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type="password"
                      minLength={authMode === "register" ? 8 : 4}
                      autoComplete={
                        authMode === "register"
                          ? "new-password"
                          : "current-password"
                      }
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        authMode === "register"
                          ? "At least 8 characters"
                          : "Enter password"
                      }
                      className="w-full min-h-[54px] pl-11 pr-4 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                    />
                  </div>
                </div>

                {authMode === "register" && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-sm font-semibold text-[var(--ink-primary)]"
                    >
                      Confirm Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-5 h-5 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-confirm-password"
                        type="password"
                        minLength={8}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full min-h-[54px] pl-11 pr-4 text-base rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {authMode === "register" && (
              <>
                {/* Anti-Bot Verification: Cloudflare Turnstile primary, hardened replay-proof check fallback */}
                <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                      <ShieldCheck className="h-4 w-4 text-[#157347] dark:text-[#34D399]" />
                      <span>Human Verification</span>
                    </span>
                    {!TURNSTILE_SITE_KEY && (
                      <button
                        type="button"
                        onClick={() => void loadHumanChallenge()}
                        disabled={loadingChallenge}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D6FA5] hover:underline dark:text-[#2E93D6]"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${loadingChallenge ? "animate-spin" : ""}`}
                        />
                        <span>New question</span>
                      </button>
                    )}
                  </div>

                  {TURNSTILE_SITE_KEY ? (
                    <TurnstileWidget
                      siteKey={TURNSTILE_SITE_KEY}
                      onToken={setTurnstileToken}
                      resetSignal={turnstileResetSignal}
                    />
                  ) : (
                    <div className="flex items-center gap-3">
                      <label
                        htmlFor="dwl-human-answer"
                        className="font-mono-tabular text-sm font-semibold text-[var(--ink-primary)] shrink-0"
                      >
                        {loadingChallenge
                          ? "Loading check..."
                          : challengePrompt || 'Tap "New question"'}
                      </label>
                      <input
                        id="dwl-human-answer"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        required
                        autoComplete="off"
                        value={challengeAnswer}
                        onChange={(e) =>
                          setChallengeAnswer(
                            e.target.value.replace(/[^\d-]/g, "")
                          )
                        }
                        placeholder="Answer"
                        className="min-h-[44px] w-24 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-3 font-mono-tabular text-base font-semibold text-[var(--ink-primary)] focus:outline-none focus:border-[#C4A47C]"
                      />
                    </div>
                  )}
                </div>

                {/* Mandatory Privacy Policy Consent Checkbox */}
                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedPrivacy}
                    onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--hairline)] accent-[#14362B]"
                  />
                  <span>
                    I confirm I am a real person and agree to the{" "}
                    <Link
                      href="/privacy"
                      className="font-semibold text-[#1D6FA5] underline underline-offset-2 dark:text-[#2E93D6]"
                    >
                      Privacy Policy
                    </Link>{" "}
                    (UAE PDPL data protection notice).
                  </span>
                </label>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#C2410C]/45 bg-[#FFF7ED] dark:bg-[#2A150B] px-4 py-3 text-sm font-medium text-[#9A3412] dark:text-[#FDBA74]"
              >
                {error}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-xl border border-[#157347]/40 bg-[#ECFDF5] dark:bg-[#0F2A1F] px-4 py-3 text-sm font-medium text-[#14532D] dark:text-[#A7F3D0] flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="dwl-btn dwl-btn-primary dwl-btn-lg w-full !min-h-[54px] !text-base"
            >
              <span>
                {submitting
                  ? "Please wait..."
                  : authMode === "register"
                    ? "Verify & Create Farm Account"
                    : "Sign In"}
              </span>
            </button>
          </form>

          <div className="pt-3 border-t border-[var(--hairline-subtle)] flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#157347] dark:text-[#34D399]" />
              <span>Encrypted session · HttpOnly cookie</span>
            </span>
          </div>
        </section>
      )}

      {/* Privacy Policy Footer Link */}
      <div className="pt-1 flex items-center justify-center text-xs font-medium text-[var(--ink-muted)]">
        <Link
          href="/privacy"
          className="transition-colors hover:text-[#1D6FA5] dark:hover:text-[#2E93D6] hover:underline underline-offset-4"
        >
          Privacy Policy
        </Link>
      </div>
    </div>
  );
}
