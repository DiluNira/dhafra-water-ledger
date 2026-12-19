import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-2">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D6FA5] hover:underline dark:text-[#2E93D6]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Sign In</span>
          </Link>
          <span className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--ink-muted)]">
            Effective Dec 2026
          </span>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            Privacy Policy &amp; Data Notice
          </h1>
          <span
            lang="ar"
            dir="rtl"
            className="font-arabic text-base text-[#9F7C50] dark:text-[#DEC298]"
          >
            سياسة الخصوصية وحماية البيانات
          </span>
        </div>

        <p className="text-sm text-[var(--ink-secondary)]">
          How Dhafra Water Ledger collects, protects, and uses your personal and
          farm operational data in alignment with UAE Federal Decree-Law No. 45
          of 2021 on the Protection of Personal Data (UAE PDPL).
        </p>
      </div>

      <section className="emblem-card rounded-3xl p-5 sm:p-7 space-y-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)] p-3.5 text-xs text-[var(--ink-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#157347] dark:text-[#34D399]" />
          <span>
            <strong className="text-[var(--ink-primary)]">
              Hackathon Pilot Notice:
            </strong>{" "}
            Dhafra Water Ledger is an MVP built by Team 404 (Footprint Not
            Found) for Tatweer Hackathon Edition 2 in Al Dhafra, UAE. It is not
            an official EAD or ADAFSA government portal. This notice will be
            reviewed by UAE legal counsel prior to commercial deployment.
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            1. What Personal &amp; Farm Data We Collect
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-[var(--ink-primary)]">
                Account credentials:
              </strong>{" "}
              Full name, UAE mobile number or email address, role (Farm Owner or
              Worker), and a salted PBKDF2-SHA256 hash of your PIN or password
              (plaintext passwords are never stored).
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Farm &amp; irrigation records:
              </strong>{" "}
              Farm name, region, tree/plant count, irrigation mode, water
              salinity tier, meter register readings (m³), and broken-valve SOS
              logs.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Meter &amp; valve photos:
              </strong>{" "}
              When you upload a borehole meter or broken valve photo on{" "}
              <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono-tabular text-xs">
                /meter
              </code>{" "}
              or{" "}
              <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono-tabular text-xs">
                /sos
              </code>
              , the image is compressed in your browser and sent transiently for
              OCR/fault extraction. Raw photo files are not permanently stored
              in our database and are never sold.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Anti-bot &amp; security signals:
              </strong>{" "}
              Transient per-IP rate-limit counters in edge memory and
              HMAC-signed human-verification tokens to block automated abuse.
            </li>
          </ul>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            2. Purpose &amp; Lawful Basis
          </h2>
          <p>
            We process your data based on your{" "}
            <strong className="text-[var(--ink-primary)]">
              explicit consent
            </strong>{" "}
            at registration and to deliver the irrigation scheduling, meter
            logging, and valve-SOS features you request. We never sell personal
            or farm data and run zero third-party ad trackers.
          </p>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            3. Infrastructure &amp; Third-Party Processors
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-[var(--ink-primary)]">
                Cloudflare Pages:
              </strong>{" "}
              Edge hosting, TLS encryption, and strict security headers.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Neon Serverless Postgres:
              </strong>{" "}
              Encrypted storage for user accounts, farms, meter readings, and
              SOS alerts.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Open-Meteo:</strong>{" "}
              Receives only regional latitude/longitude coordinates (no personal
              data) to fetch live ET₀ weather forecasts.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Optional Gemini Vision API &amp; Meta WhatsApp Cloud API:
              </strong>{" "}
              Used only when enabled by the operator for live meter/valve photo
              analysis or automated 6:00 AM WhatsApp worker dispatch.
            </li>
          </ul>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            4. Security, Multi-Tenant Isolation &amp; Retention
          </h2>
          <p>
            Sessions use HMAC-SHA256 signed{" "}
            <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono-tabular text-xs">
              HttpOnly; Secure; SameSite=Lax
            </code>{" "}
            cookies. Unauthenticated endpoints mask phone numbers. Non-admin
            farm accounts can only view and mutate records belonging to their
            own farm. Data is retained only while your account is active or
            until you request erasure.
          </p>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            5. Your Rights Under UAE PDPL
          </h2>
          <p>
            Under UAE Federal Decree-Law No. 45 of 2021, you have the right to
            access your personal data, request corrections, request deletion of
            your account and farm logs, restrict processing, or withdraw consent
            at any time. To submit a request during the pilot, contact{" "}
            <span className="font-mono-tabular text-xs text-[var(--ink-primary)]">
              admin@dhafra.ae
            </span>
            .
          </p>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            6. Cookies &amp; Local Storage
          </h2>
          <p>
            We use one strictly necessary session cookie (
            <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono-tabular text-xs">
              dwl_session
            </code>
            ) and browser{" "}
            <code className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono-tabular text-xs">
              localStorage
            </code>{" "}
            for your theme and local demo preferences. No advertising or
            cross-site tracking cookies are used.
          </p>
        </div>
      </section>
    </div>
  );
}
