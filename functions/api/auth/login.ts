import {
  DEMO_MULTI_TENANT_USERS,
  SEEDED_ADMIN_PASSWORD_HASH,
  SessionUser,
  UserRole,
  buildSessionCookie,
  getAuthSecret,
  getDemoAdminUser,
  isAuthConfigError,
  signSessionToken,
  verifyPassword,
} from "../../_lib/auth";
import {
  PagesContext,
  buildCorsHeaders,
  checkSlidingWindowLimit,
  clearSlidingWindowLimit,
  getDatabaseMode,
  getRequestClientIp,
  getSql,
  hashRateLimitKey,
  normalizePhoneKey,
  parseJsonBody,
  recordSlidingWindowAttempt,
  sanitizePhone,
  sanitizeText,
  withRlsSql,
} from "../../_lib/db";

interface LoginBody {
  phone?: string;
  email?: string;
  pin?: string;
  password?: string;
}

interface DbUserRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  password_hash: string;
  role: UserRole;
  farm_id?: string | null;
}

interface BackoffEntry {
  failures: number;
  lockedUntil: number;
  lastAttempt: number;
}

const MAX_FREE_FAILURES = 5;
const DB_MAX_FAILED_LOGINS = 10;
const DB_WINDOW_MINUTES = 15;
const BASE_LOCKOUT_SEC = 15;
const MAX_LOCKOUT_SEC = 300;
const STALE_ENTRY_MS = 15 * 60_000;
const failureTracker = new Map<string, BackoffEntry>();

export function _resetLoginBackoffForTests(): void {
  failureTracker.clear();
}

function recordFailure(key: string, nowMs = Date.now()): number {
  const prev = failureTracker.get(key);
  const failures =
    prev && nowMs - prev.lastAttempt < STALE_ENTRY_MS ? prev.failures + 1 : 1;
  let lockoutSec = 0;
  let lockedUntil = 0;
  if (failures >= MAX_FREE_FAILURES) {
    lockoutSec = Math.min(
      MAX_LOCKOUT_SEC,
      BASE_LOCKOUT_SEC * Math.pow(2, failures - MAX_FREE_FAILURES)
    );
    lockedUntil = nowMs + lockoutSec * 1000;
  }
  failureTracker.set(key, { failures, lockedUntil, lastAttempt: nowMs });
  return lockoutSec;
}

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("POST, OPTIONS", context?.request),
  });
}

export async function onRequestPost(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("POST, OPTIONS", context.request);
  try {
    // Fail-closed check: if DATABASE_URL is configured without a valid >=32-char AUTH_SECRET, return 500 immediately
    getAuthSecret(context.env);

    const parsed = await parseJsonBody<LoginBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: corsHeaders }
      );
    }

    const body = parsed.data;
    const rawPhone = sanitizePhone(body.phone, "");
    const phone = rawPhone ? normalizePhoneKey(rawPhone) : null;
    const emailRaw = sanitizeText(body.email, 160).toLowerCase();
    const email =
      emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)
        ? emailRaw
        : null;

    const secret =
      typeof body.pin === "string" && body.pin.trim().length > 0
        ? body.pin.trim()
        : typeof body.password === "string"
          ? body.password.trim()
          : "";

    if ((!phone && !email) || !secret) {
      return Response.json(
        { ok: false, error: "Phone or email and PIN/password are required." },
        { status: 400, headers: corsHeaders }
      );
    }

    const ip = getRequestClientIp(context.request);
    const identifier = phone ?? email ?? "unknown";
    const trackerKey = `${ip}:${identifier}`;
    const dbBucketKey = await hashRateLimitKey(`dwl:login:${trackerKey}`);
    const sql = getSql(context.env);
    const nowMs = Date.now();

    // 1. Check DB-backed sliding-window failed-login limit (max 10 / 15 min)
    const dbLimit = await checkSlidingWindowLimit(
      sql,
      dbBucketKey,
      DB_MAX_FAILED_LOGINS,
      DB_WINDOW_MINUTES,
      false
    );
    if (!dbLimit.allowed) {
      return Response.json(
        {
          ok: false,
          error:
            "Too many failed sign-in attempts. Please wait 15 minutes before trying again.",
        },
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Retry-After": String(dbLimit.retryAfterSec),
          },
        }
      );
    }

    // 2. Check fast in-memory exponential backoff
    const existing = failureTracker.get(trackerKey);
    if (existing && existing.lockedUntil > nowMs) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing.lockedUntil - nowMs) / 1000)
      );
      return Response.json(
        {
          ok: false,
          error:
            "Too many failed sign-in attempts. Please wait before trying again.",
        },
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Retry-After": String(retryAfterSec),
          },
        }
      );
    }

    const database = getDatabaseMode(context.env);
    let user: SessionUser | null = null;

    if (sql) {
      let rows: DbUserRow[];
      try {
        const [resRows] = await withRlsSql(
          sql,
          { authLookup: true },
          (txn) => [
            txn`
              SELECT id, name, phone, email, password_hash, role, farm_id
              FROM users
              WHERE (${phone}::text IS NOT NULL AND phone = ${phone})
                 OR (${email}::text IS NOT NULL AND LOWER(email) = ${email})
              LIMIT 1
            `,
          ]
        );
        rows = resRows as unknown as DbUserRow[];
      } catch {
        const [resRows] = await withRlsSql(
          sql,
          { authLookup: true },
          (txn) => [
            txn`
              SELECT id, name, phone, email, password_hash, role
              FROM users
              WHERE (${phone}::text IS NOT NULL AND phone = ${phone})
                 OR (${email}::text IS NOT NULL AND LOWER(email) = ${email})
              LIMIT 1
            `,
          ]
        );
        rows = resRows as unknown as DbUserRow[];
      }

      const row = rows[0];
      if (!row || !(await verifyPassword(secret, row.password_hash))) {
        await recordSlidingWindowAttempt(sql, dbBucketKey, DB_WINDOW_MINUTES);
        const lockoutSec = recordFailure(trackerKey, nowMs);
        const headers: Record<string, string> = { ...corsHeaders };
        if (lockoutSec > 0) headers["Retry-After"] = String(lockoutSec);
        return Response.json(
          { ok: false, error: "Invalid phone/email or PIN/password." },
          { status: lockoutSec > 0 ? 429 : 401, headers }
        );
      }

      user = {
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        role: row.role,
        farmId: row.farm_id ?? null,
      };
    } else {
      // Graceful demo_fallback mode when DATABASE_URL is unset
      const demoAdmin = getDemoAdminUser(context.env);
      const matchedSeeded = DEMO_MULTI_TENANT_USERS.find(
        (u) =>
          (email && u.email?.toLowerCase() === email) ||
          (phone && u.phone === phone)
      );
      const isAdminIdentity =
        phone === demoAdmin.phone || email === demoAdmin.email;

      if (matchedSeeded) {
        const valid =
          (await verifyPassword(secret, matchedSeeded.passwordHash)) ||
          (isAdminIdentity &&
            (await verifyPassword(secret, SEEDED_ADMIN_PASSWORD_HASH)));
        if (!valid) {
          await recordSlidingWindowAttempt(sql, dbBucketKey, DB_WINDOW_MINUTES);
          const lockoutSec = recordFailure(trackerKey, nowMs);
          const headers: Record<string, string> = { ...corsHeaders };
          if (lockoutSec > 0) headers["Retry-After"] = String(lockoutSec);
          return Response.json(
            { ok: false, error: "Invalid credentials." },
            { status: lockoutSec > 0 ? 429 : 401, headers }
          );
        }
        user = {
          id: matchedSeeded.id,
          name: matchedSeeded.name,
          phone: matchedSeeded.phone,
          email: matchedSeeded.email,
          role: matchedSeeded.role,
          farmId: matchedSeeded.farmId ?? null,
        };
      } else if (isAdminIdentity) {
        const valid = await verifyPassword(secret, SEEDED_ADMIN_PASSWORD_HASH);
        if (!valid) {
          await recordSlidingWindowAttempt(sql, dbBucketKey, DB_WINDOW_MINUTES);
          const lockoutSec = recordFailure(trackerKey, nowMs);
          const headers: Record<string, string> = { ...corsHeaders };
          if (lockoutSec > 0) headers["Retry-After"] = String(lockoutSec);
          return Response.json(
            { ok: false, error: "Invalid credentials." },
            { status: lockoutSec > 0 ? 429 : 401, headers }
          );
        }
        user = demoAdmin;
      } else if (secret.length >= 4) {
        user = {
          id: `demo-${phone ?? email}`,
          name: email ? email.split("@")[0] : "Farm Owner (Demo)",
          phone,
          email,
          role: "farmer",
        };
      } else {
        await recordSlidingWindowAttempt(sql, dbBucketKey, DB_WINDOW_MINUTES);
        const lockoutSec = recordFailure(trackerKey, nowMs);
        const headers: Record<string, string> = { ...corsHeaders };
        if (lockoutSec > 0) headers["Retry-After"] = String(lockoutSec);
        return Response.json(
          { ok: false, error: "Invalid credentials." },
          { status: lockoutSec > 0 ? 429 : 401, headers }
        );
      }
    }

    // Clear failure backoff on successful sign-in
    failureTracker.delete(trackerKey);
    await clearSlidingWindowLimit(sql, dbBucketKey);

    const token = await signSessionToken(user, context.env);
    const cookie = buildSessionCookie(token);

    return Response.json(
      { ok: true, user, database },
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Set-Cookie": cookie,
        },
      }
    );
  } catch (err) {
    if (isAuthConfigError(err)) {
      return Response.json(
        { ok: false, error: "Server auth secret is not configured." },
        { status: 500, headers: corsHeaders }
      );
    }
    return Response.json(
      { ok: false, error: "Unable to sign in right now." },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "POST") return onRequestPost(context);
  if (method === "OPTIONS") return onRequestOptions(context);
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: buildCorsHeaders("POST, OPTIONS", context.request, {
        Allow: "POST, OPTIONS",
      }),
    }
  );
}
