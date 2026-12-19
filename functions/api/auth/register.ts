import {
  SessionUser,
  UserRole,
  buildSessionCookie,
  getAuthSecret,
  getSessionFromRequest,
  hashPassword,
  isAuthConfigError,
  signSessionToken,
} from "../../_lib/auth";
import {
  PagesContext,
  buildCorsHeaders,
  checkSlidingWindowLimit,
  getDatabaseMode,
  getRequestClientIp,
  getSql,
  hashRateLimitKey,
  normalizePhoneKey,
  parseJsonBody,
  sanitizePhone,
  sanitizeText,
  withRlsSql,
} from "../../_lib/db";
import {
  consumeChallengeNonce,
  verifyHumanChallenge,
  verifyTurnstileToken,
} from "./challenge";

interface RegisterBody {
  name?: string;
  phone?: string;
  email?: string;
  pin?: string;
  password?: string;
  role?: string;
  inviteCode?: string;
  invite_code?: string;
  turnstileToken?: string;
  challengeToken?: string;
  challengeAnswer?: string | number;
  acceptedPrivacy?: boolean;
  website?: string;
}

const REGISTER_MAX_ATTEMPTS = 5;
const REGISTER_WINDOW_MINUTES = 15;

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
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

    const parsed = await parseJsonBody<RegisterBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: corsHeaders }
      );
    }

    const body = parsed.data;
    const sql = getSql(context.env);
    const clientIp = getRequestClientIp(context.request);

    // 1. DB-backed sliding-window rate limit: max 5 registrations per hashed IP per 15 min
    const ipHash = await hashRateLimitKey(`dwl:reg:${clientIp}`);
    const rl = await checkSlidingWindowLimit(
      sql,
      ipHash,
      REGISTER_MAX_ATTEMPTS,
      REGISTER_WINDOW_MINUTES,
      true
    );
    if (!rl.allowed) {
      return Response.json(
        {
          ok: false,
          error:
            "Too many registration attempts from this address. Please try again in 15 minutes.",
        },
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Retry-After": String(rl.retryAfterSec),
          },
        }
      );
    }

    // 2. Anti-bot & consent gate
    const caller = await getSessionFromRequest(context.request, context.env);
    const isAdminCaller = caller?.role === "admin";
    const configuredInvite = (context.env?.INVITE_CODE ?? "").trim();
    const providedInvite = sanitizeText(
      body.inviteCode ?? body.invite_code,
      128
    );
    const hasValidInvite = Boolean(
      configuredInvite &&
        providedInvite &&
        timingSafeEqual(providedInvite, configuredInvite)
    );

    if (!isAdminCaller && !hasValidInvite) {
      if (typeof body.website === "string" && body.website.trim().length > 0) {
        return Response.json(
          { ok: false, error: "Automated submission rejected." },
          { status: 403, headers: corsHeaders }
        );
      }

      const turnstileSecret = context.env?.TURNSTILE_SECRET_KEY?.trim() ?? "";
      if (turnstileSecret && !turnstileSecret.startsWith("your_")) {
        const tsCheck = await verifyTurnstileToken(
          body.turnstileToken,
          clientIp,
          turnstileSecret
        );
        if (!tsCheck.ok) {
          return Response.json(
            { ok: false, error: tsCheck.reason },
            { status: 403, headers: corsHeaders }
          );
        }
      } else {
        const humanCheck = await verifyHumanChallenge(
          body.challengeToken,
          body.challengeAnswer,
          context.env
        );
        if (!humanCheck.ok) {
          return Response.json(
            { ok: false, error: humanCheck.reason },
            { status: 403, headers: corsHeaders }
          );
        }
        const nonceRes = await consumeChallengeNonce(
          sql,
          humanCheck.nonce,
          humanCheck.exp
        );
        if (!nonceRes.ok) {
          return Response.json(
            { ok: false, error: nonceRes.reason },
            { status: 400, headers: corsHeaders }
          );
        }
      }

      if (body.acceptedPrivacy !== true) {
        return Response.json(
          {
            ok: false,
            error:
              "Please review and accept the Privacy Policy before creating an account.",
          },
          { status: 400, headers: corsHeaders }
        );
      }
    }

    const name = sanitizeText(body.name, 100);
    const rawPhone = sanitizePhone(body.phone, "");
    const phone = rawPhone ? normalizePhoneKey(rawPhone) : null;
    const emailRaw = sanitizeText(body.email, 160).toLowerCase();
    const email =
      emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)
        ? emailRaw
        : null;

    if (!name || name.length < 2) {
      return Response.json(
        { ok: false, error: "Please enter your name (at least 2 characters)." },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!phone && !email) {
      return Response.json(
        { ok: false, error: "Please provide a valid phone number or email address." },
        { status: 400, headers: corsHeaders }
      );
    }

    const isPinRegistration =
      typeof body.pin === "string" && body.pin.trim().length > 0;
    const secret = isPinRegistration
      ? body.pin!.trim()
      : typeof body.password === "string"
        ? body.password.trim()
        : "";

    if (isPinRegistration) {
      if (!/^\d{4,6}$/.test(secret)) {
        return Response.json(
          { ok: false, error: "PIN must be 4 to 6 digits." },
          { status: 400, headers: corsHeaders }
        );
      }
    } else if (secret.length < 8 || secret.length > 128) {
      return Response.json(
        {
          ok: false,
          error: "Password must be at least 8 characters.",
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Strict role allowlist: public self-registration is strictly 'farmer' (never 'admin')
    const role: UserRole =
      isAdminCaller && body.role === "admin"
        ? "admin"
        : isAdminCaller && body.role === "owner"
          ? "owner"
          : "farmer";

    const id = `user-${crypto.randomUUID()}`;
    const database = getDatabaseMode(context.env);

    if (sql) {
      const [existing] = await withRlsSql(sql, { authLookup: true }, (txn) => [
        txn`
          SELECT id FROM users
          WHERE (${phone}::text IS NOT NULL AND phone = ${phone})
             OR (${email}::text IS NOT NULL AND LOWER(email) = ${email})
          LIMIT 1
        `,
      ]);
      if (existing.length > 0) {
        return Response.json(
          { ok: false, error: "An account with that phone or email already exists." },
          { status: 409, headers: corsHeaders }
        );
      }

      const passwordHash = await hashPassword(secret);
      await withRlsSql(sql, { authLookup: true }, (txn) => [
        txn`
          INSERT INTO users (id, name, phone, email, password_hash, role)
          VALUES (${id}, ${name}, ${phone}, ${email}, ${passwordHash}, ${role})
        `,
      ]);
    }

    const user: SessionUser = { id, name, phone, email, role, farmId: null };
    const token = await signSessionToken(user, context.env);
    const cookie = buildSessionCookie(token);

    return Response.json(
      { ok: true, user, database },
      {
        status: 201,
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
      { ok: false, error: "Unable to complete registration." },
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
