import { neon, NeonQueryFunction, NeonQueryFunctionInTransaction, NeonQueryInTransaction } from "@neondatabase/serverless";

export type DataSource = "real" | "test" | "simulated";

export interface PagesEnv {
  DATABASE_URL?: string;
  AUTH_SECRET?: string;
  INVITE_CODE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_APP_SECRET?: string;
  ADMIN_WHATSAPP_NUMBER?: string;
  GEMINI_API_KEY?: string;
  TRANSLATE_API_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  ADMIN_SETUP_TOKEN?: string;
  CRON_SECRET?: string;
  [key: string]: string | undefined;
}

export interface PagesContext {
  request: Request;
  env?: PagesEnv;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export type NeonSql = NeonQueryFunction<false, false>;

export const VALID_DATA_SOURCES = new Set<DataSource>([
  "real",
  "test",
  "simulated",
]);

export const DEFAULT_ADMIN_WHATSAPP = "+971500000000";
export const DEFAULT_ADMIN_WHATSAPP_DISPLAY = "+971 50 000 0000";
export const DEFAULT_ADMIN_WHATSAPP_WA_ID = "971500000000";

export const PRODUCTION_ORIGIN = "https://dhafra-water-ledger.pages.dev";

export const ALLOWED_CORS_ORIGINS = new Set<string>([
  PRODUCTION_ORIGIN,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

export function resolveAllowedCorsOrigin(request?: Request): string {
  const originHeader = request?.headers.get("Origin")?.trim();
  if (!originHeader) {
    return PRODUCTION_ORIGIN;
  }
  try {
    const parsedOrigin = new URL(originHeader).origin;
    if (ALLOWED_CORS_ORIGINS.has(parsedOrigin)) {
      return parsedOrigin;
    }
    if (request) {
      const reqOrigin = new URL(request.url).origin;
      if (parsedOrigin === reqOrigin) {
        return parsedOrigin;
      }
    }
  } catch {
    // Fall through to production origin
  }
  return PRODUCTION_ORIGIN;
}

export function buildCorsHeaders(
  methods: string,
  requestOrExtra?: Request | Record<string, string>,
  extra: Record<string, string> = {}
): Record<string, string> {
  const isRequest =
    typeof Request !== "undefined" && requestOrExtra instanceof Request;
  const request = isRequest ? requestOrExtra : undefined;
  const extraHeaders = isRequest
    ? extra
    : (requestOrExtra as Record<string, string> | undefined) ?? {};

  return {
    "Access-Control-Allow-Origin": resolveAllowedCorsOrigin(request),
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Setup-Token",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...extraHeaders,
  };
}

export function getAdminWhatsAppConfig(env?: PagesEnv): {
  number: string;
  display: string;
  waId: string;
} {
  const raw = env?.ADMIN_WHATSAPP_NUMBER?.trim();
  if (!raw || raw.startsWith("your_")) {
    return {
      number: DEFAULT_ADMIN_WHATSAPP,
      display: DEFAULT_ADMIN_WHATSAPP_DISPLAY,
      waId: DEFAULT_ADMIN_WHATSAPP_WA_ID,
    };
  }
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) {
    return {
      number: DEFAULT_ADMIN_WHATSAPP,
      display: DEFAULT_ADMIN_WHATSAPP_DISPLAY,
      waId: DEFAULT_ADMIN_WHATSAPP_WA_ID,
    };
  }
  return {
    number: `+${digits}`,
    display: raw,
    waId: digits,
  };
}

export function maskPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return "Protected (sign in to view)";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  const last2 = digits.slice(-2);
  const prefix = digits.startsWith("971") ? "+971" : `+${digits.slice(0, 2)}`;
  return `${prefix} •• ••• ••${last2}`;
}

export function isConfiguredDatabaseUrl(url: string | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.length === 0) return false;
  if (trimmed.startsWith("your_") || trimmed.includes("user:password@ep-")) {
    return false;
  }
  return (
    trimmed.startsWith("postgres://") || trimmed.startsWith("postgresql://")
  );
}

/**
 * Returns an Edge-safe Neon HTTP SQL client when DATABASE_URL is configured,
 * or null in demo_fallback mode.
 */
export function getSql(env?: PagesEnv): NeonSql | null {
  const url = env?.DATABASE_URL;
  if (!isConfiguredDatabaseUrl(url)) {
    return null;
  }
  return neon(url);
}

export function getDatabaseMode(
  env?: PagesEnv
): "neon_live" | "demo_fallback" {
  return isConfiguredDatabaseUrl(env?.DATABASE_URL)
    ? "neon_live"
    : "demo_fallback";
}

export function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>?/g, "")
    .replace(/[<>]/g, "")
    .replace(/javascript:/gi, "")
    .trim()
    .slice(0, maxLen);
}

export function sanitizePhone(input: unknown, fallback = ""): string {
  if (typeof input !== "string") return fallback;
  const cleaned = input.replace(/[^\d+\-\s()]/g, "").trim().slice(0, 24);
  const digits = cleaned.replace(/\D/g, "");
  return digits.length >= 6 ? cleaned : fallback;
}

export function normalizePhoneKey(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 0) return "";
  return `+${digits}`;
}

export function parseDataSource(
  value: unknown,
  fallback: DataSource = "real"
): DataSource {
  if (typeof value === "string" && VALID_DATA_SOURCES.has(value as DataSource)) {
    return value as DataSource;
  }
  return fallback;
}

const MAX_JSON_BYTES = 64 * 1024;
const textEncoder = new TextEncoder();

export async function parseJsonBody<T = Record<string, unknown>>(
  request: Request
): Promise<
  { ok: true; data: T } | { ok: false; status: number; error: string }
> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BYTES) {
    return {
      ok: false,
      status: 413,
      error: "Payload exceeds maximum allowed size",
    };
  }

  const rawText = await request.text();
  if (textEncoder.encode(rawText).byteLength > MAX_JSON_BYTES) {
    return {
      ok: false,
      status: 413,
      error: "Payload exceeds maximum allowed size",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON payload" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: "JSON body must be an object" };
  }

  return { ok: true, data: parsed as T };
}

export interface RlsSessionContext {
  userId?: string | null;
  role?: string | null;
  farmId?: string | null;
  authLookup?: boolean;
}

export type NeonTxn = NeonQueryFunctionInTransaction<false, false>;

/**
 * Executes one or more SQL queries inside a single Postgres transaction with
 * transaction-local RLS session variables (`set_config(..., true)`):
 *   - app.user_id
 *   - app.user_role
 *   - app.farm_id
 *   - app.auth_lookup
 *
 * Returns the array of query result sets corresponding to `buildQueries(txn)`
 * (excluding the initial `set_config` statement).
 */
export async function withRlsSql(
  sql: NeonSql,
  session: RlsSessionContext | null | undefined,
  buildQueries: (txn: NeonTxn) => NeonQueryInTransaction[]
): Promise<Record<string, unknown>[][]> {
  const userId = session?.userId ?? "";
  const userRole = session?.role ?? "";
  const farmId = session?.farmId ?? "";
  const authLookup = session?.authLookup ? "1" : "0";

  const results = await sql.transaction((txn) => [
    txn`SELECT
      set_config('app.user_id', ${userId}, true),
      set_config('app.user_role', ${userRole}, true),
      set_config('app.farm_id', ${farmId}, true),
      set_config('app.auth_lookup', ${authLookup}, true)`,
    ...buildQueries(txn),
  ]);

  return results.slice(1) as Record<string, unknown>[][];
}

/**
 * Convenience wrapper that resolves the Neon client from `env` and runs
 * `buildQueries` inside a transaction-local RLS context. Returns `null` when
 * `DATABASE_URL` is not configured (`demo_fallback`).
 */
export async function withRlsContext(
  env: PagesEnv | undefined,
  session: RlsSessionContext | null | undefined,
  buildQueries: (txn: NeonTxn) => NeonQueryInTransaction[]
): Promise<Record<string, unknown>[][] | null> {
  const sql = getSql(env);
  if (!sql) return null;
  return withRlsSql(sql, session, buildQueries);
}

// ============================================================================
// DB-BACKED SLIDING-WINDOW RATE LIMITER (with in-memory demo_fallback)
// ============================================================================

const inMemoryAuthLimits = new Map<string, number[]>();

export function _resetDbRateLimitsForTests(): void {
  inMemoryAuthLimits.clear();
}

export function getRequestClientIp(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP")?.trim() ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export async function hashRateLimitKey(raw: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", textEncoder.encode(raw));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 48);
}

export async function checkSlidingWindowLimit(
  sql: NeonSql | null,
  bucketKey: string,
  maxAttempts: number,
  windowMinutes: number,
  recordNow: boolean
): Promise<{ allowed: boolean; count: number; retryAfterSec: number }> {
  const windowMs = windowMinutes * 60_000;
  const now = Date.now();

  if (sql) {
    try {
      const rows = (await sql`
        SELECT COUNT(*)::int AS cnt
        FROM auth_rate_limits
        WHERE bucket_key = ${bucketKey}
          AND created_at > NOW() - (${windowMinutes} * INTERVAL '1 minute')
      `) as Array<{ cnt: number }>;
      const count = Number(rows[0]?.cnt ?? 0);
      if (count >= maxAttempts) {
        return { allowed: false, count, retryAfterSec: windowMinutes * 60 };
      }
      if (recordNow) {
        await sql`
          INSERT INTO auth_rate_limits (bucket_key) VALUES (${bucketKey})
        `;
        // Best-effort opportunistic prune of entries older than 24h
        await sql`
          DELETE FROM auth_rate_limits WHERE created_at < NOW() - INTERVAL '24 hours'
        `.catch(() => {});
        return { allowed: true, count: count + 1, retryAfterSec: 0 };
      }
      return { allowed: true, count, retryAfterSec: 0 };
    } catch {
      // Fall back to in-memory if table not initialized yet
    }
  }

  const cutoff = now - windowMs;
  const fresh = (inMemoryAuthLimits.get(bucketKey) ?? []).filter((t) => t > cutoff);
  if (fresh.length >= maxAttempts) {
    const oldest = fresh[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    inMemoryAuthLimits.set(bucketKey, fresh);
    return { allowed: false, count: fresh.length, retryAfterSec };
  }
  if (recordNow) {
    fresh.push(now);
    inMemoryAuthLimits.set(bucketKey, fresh);
  }
  return { allowed: true, count: fresh.length, retryAfterSec: 0 };
}

export async function recordSlidingWindowAttempt(
  sql: NeonSql | null,
  bucketKey: string,
  windowMinutes: number
): Promise<void> {
  const windowMs = windowMinutes * 60_000;
  const now = Date.now();
  if (sql) {
    try {
      await sql`INSERT INTO auth_rate_limits (bucket_key) VALUES (${bucketKey})`;
      return;
    } catch {
      // Fall through to in-memory
    }
  }
  const cutoff = now - windowMs;
  const fresh = (inMemoryAuthLimits.get(bucketKey) ?? []).filter((t) => t > cutoff);
  fresh.push(now);
  inMemoryAuthLimits.set(bucketKey, fresh);
}

export async function clearSlidingWindowLimit(
  sql: NeonSql | null,
  bucketKey: string
): Promise<void> {
  inMemoryAuthLimits.delete(bucketKey);
  if (sql) {
    try {
      await sql`DELETE FROM auth_rate_limits WHERE bucket_key = ${bucketKey}`;
    } catch {
      // Ignore if table not initialized
    }
  }
}
