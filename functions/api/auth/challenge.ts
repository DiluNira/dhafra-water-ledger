import {
  constantTimeStringEqual,
  getAuthSecret,
  isAuthConfigError,
} from "../../_lib/auth";
import {
  buildCorsHeaders,
  type NeonSql,
  type PagesContext,
  type PagesEnv,
} from "../../_lib/db";

const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_MIN_DWELL_MS = 1500; // 1.5s minimum human completion time
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Signed token payload — NEVER includes the plaintext answer.
 * `answerHash = HMAC-SHA256(AUTH_SECRET, "${nonce}:${expectedAnswer}:${exp}")`.
 */
interface ChallengePayload {
  nonce: string;
  iat: number;
  exp: number;
  answerHash: string;
}

const usedDemoNonces = new Map<string, number>();

export function _resetChallengeNoncesForTests(): void {
  usedDemoNonces.clear();
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded =
    str.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function randomInt(min: number, max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return min + (buf[0] % (max - min + 1));
}

async function hmacSign(
  purpose: string,
  message: string,
  secret: string
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`${purpose}:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToBase64Url(new Uint8Array(sigBuf));
}

async function computeAnswerHash(
  nonce: string,
  answer: number,
  exp: number,
  secret: string
): Promise<string> {
  return hmacSign("dwl-answer-hash", `${nonce}:${answer}:${exp}`, secret);
}

export async function createHumanChallenge(env?: PagesEnv): Promise<{
  prompt: string;
  challengeToken: string;
  expiresInSeconds: number;
}> {
  const secret = getAuthSecret(env);
  const useAdd = randomInt(0, 1) === 0;
  let a: number;
  let b: number;
  let ans: number;
  let prompt: string;

  if (useAdd) {
    a = randomInt(2, 12);
    b = randomInt(2, 9);
    ans = a + b;
    prompt = `What is ${a} + ${b}?`;
  } else {
    a = randomInt(7, 16);
    b = randomInt(2, a - 2);
    ans = a - b;
    prompt = `What is ${a} − ${b}?`;
  }

  const now = Date.now();
  const exp = now + CHALLENGE_TTL_MS;
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const nonce = bytesToBase64Url(nonceBytes);
  const answerHash = await computeAnswerHash(nonce, ans, exp, secret);

  const payload: ChallengePayload = {
    nonce,
    iat: now,
    exp,
    answerHash,
  };

  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigB64 = await hmacSign("dwl-human-challenge", payloadB64, secret);
  return {
    prompt,
    challengeToken: `${payloadB64}.${sigB64}`,
    expiresInSeconds: Math.floor(CHALLENGE_TTL_MS / 1000),
  };
}

export async function verifyHumanChallenge(
  token: unknown,
  answer: unknown,
  env?: PagesEnv,
  minDwellMs = DEFAULT_MIN_DWELL_MS
): Promise<
  | { ok: true; nonce: string; exp: number }
  | { ok: false; reason: string; status?: number }
> {
  if (typeof token !== "string" || !token.includes(".")) {
    return {
      ok: false,
      reason:
        "Please complete the human verification check to confirm you are a real person.",
    };
  }
  const parts = token.trim().split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      ok: false,
      reason: "Human verification token is invalid. Please refresh the check.",
    };
  }

  const numericAnswer =
    typeof answer === "number"
      ? answer
      : typeof answer === "string" && /^-?\d+$/.test(answer.trim())
        ? Number.parseInt(answer.trim(), 10)
        : Number.NaN;

  if (!Number.isFinite(numericAnswer)) {
    return {
      ok: false,
      reason: "Please enter the number answer for the human verification check.",
    };
  }

  try {
    const secret = getAuthSecret(env);
    const [payloadB64, sigB64] = parts;
    const expectedSigB64 = await hmacSign(
      "dwl-human-challenge",
      payloadB64,
      secret
    );
    if (!constantTimeStringEqual(expectedSigB64, sigB64)) {
      return {
        ok: false,
        reason:
          "Human verification signature failed. Please refresh and try again.",
      };
    }

    const parsed = JSON.parse(
      decoder.decode(base64UrlToBytes(payloadB64))
    ) as Partial<ChallengePayload>;

    const now = Date.now();
    if (
      typeof parsed.nonce !== "string" ||
      !parsed.nonce ||
      typeof parsed.answerHash !== "string" ||
      !parsed.answerHash ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return {
        ok: false,
        reason: "Human verification challenge is malformed. Please refresh.",
      };
    }

    if (now > parsed.exp) {
      return {
        ok: false,
        reason:
          'Human verification check expired. Please click "New question" and try again.',
      };
    }

    if (now - parsed.iat < minDwellMs) {
      return {
        ok: false,
        reason: "Submitted too quickly. Please wait a moment and submit again.",
      };
    }

    const expectedAnswerHash = await computeAnswerHash(
      parsed.nonce,
      numericAnswer,
      parsed.exp,
      secret
    );
    if (!constantTimeStringEqual(expectedAnswerHash, parsed.answerHash)) {
      return {
        ok: false,
        reason: "Incorrect human verification answer. Please try again.",
      };
    }

    return { ok: true, nonce: parsed.nonce, exp: parsed.exp };
  } catch {
    return {
      ok: false,
      reason: "Unable to verify human check. Please refresh and try again.",
    };
  }
}

/**
 * Atomically consumes a challenge nonce so the same token can NEVER be replayed.
 * Uses Neon Postgres `auth_challenge_nonces` when `sql` is available, and an
 * in-memory Map fallback in `demo_fallback` mode.
 */
export async function consumeChallengeNonce(
  sql: NeonSql | null,
  nonce: string,
  expMs: number
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (sql) {
    try {
      const inserted = (await sql`
        INSERT INTO auth_challenge_nonces (nonce, expires_at)
        VALUES (${nonce}, to_timestamp(${expMs} / 1000.0))
        ON CONFLICT (nonce) DO NOTHING
        RETURNING nonce
      `) as Array<{ nonce: string }>;

      // Opportunistic prune of expired nonces
      await sql`
        DELETE FROM auth_challenge_nonces WHERE expires_at < NOW()
      `.catch(() => {});

      if (inserted.length === 0) {
        return {
          ok: false,
          reason:
            'This verification challenge was already used. Please click "New question" and try again.',
        };
      }
      return { ok: true };
    } catch {
      // Fall through to in-memory replay protection if table not yet initialized
    }
  }

  const now = Date.now();
  for (const [k, exp] of usedDemoNonces.entries()) {
    if (exp <= now) usedDemoNonces.delete(k);
  }
  if (usedDemoNonces.has(nonce)) {
    return {
      ok: false,
      reason:
        'This verification challenge was already used. Please click "New question" and try again.',
    };
  }
  usedDemoNonces.set(nonce, expMs);
  return { ok: true };
}

/**
 * Server-side Cloudflare Turnstile siteverify check.
 * Rejects with `{ ok: false }` whenever `success !== true`.
 */
export async function verifyTurnstileToken(
  token: unknown,
  remoteIp: string,
  secretKey: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (typeof token !== "string" || token.trim().length < 10) {
    return {
      ok: false,
      reason: "Please complete the Cloudflare Turnstile verification check.",
    };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secretKey);
    form.set("response", token.trim());
    if (remoteIp && remoteIp !== "unknown") {
      form.set("remoteip", remoteIp);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        reason: "Unable to verify Cloudflare Turnstile challenge. Please retry.",
      };
    }

    const data = (await res.json().catch(() => null)) as {
      success?: boolean;
    } | null;

    if (!data || data.success !== true) {
      return {
        ok: false,
        reason: "Cloudflare Turnstile verification failed. Please try again.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Cloudflare Turnstile verification error. Please try again.",
    };
  }
}

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("GET, OPTIONS", context?.request),
  });
}

export async function onRequestGet(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("GET, OPTIONS", context.request);
  try {
    getAuthSecret(context.env);
    const challenge = await createHumanChallenge(context.env);
    const turnstileEnabled = Boolean(
      context.env?.TURNSTILE_SECRET_KEY?.trim() &&
        !context.env.TURNSTILE_SECRET_KEY.trim().startsWith("your_")
    );
    return Response.json(
      { ok: true, turnstileEnabled, ...challenge },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    if (isAuthConfigError(err)) {
      return Response.json(
        { ok: false, error: "Server auth secret is not configured." },
        { status: 500, headers: corsHeaders }
      );
    }
    return Response.json(
      { ok: false, error: "Unable to generate verification challenge." },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "OPTIONS") return onRequestOptions(context);
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: buildCorsHeaders("GET, OPTIONS", context.request, {
        Allow: "GET, OPTIONS",
      }),
    }
  );
}
