import type { PagesEnv } from "./db";

export type UserRole = "admin" | "owner" | "worker";

export interface SessionUser {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
}

interface SessionPayload extends SessionUser {
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = "dwl_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100_000;
const FALLBACK_DEV_SECRET = "dhafra_water_ledger_edge_session_secret_2026";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const parsed = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(parsed)) return new Uint8Array(0);
    out[i] = parsed;
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Edge-safe PBKDF2-SHA256 salted password / PIN hashing via Web Crypto API.
 * Format: pbkdf2_sha256$<iterations>$<saltHex>$<hashHex>
 */
export async function hashPassword(
  secret: string,
  providedSaltHex?: string
): Promise<string> {
  const salt = providedSaltHex
    ? hexToBytes(providedSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );

  const hashBytes = new Uint8Array(derivedBits);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(hashBytes)}`;
}

/**
 * Verifies a plaintext password or 4-digit PIN against a stored PBKDF2-SHA256 hash.
 */
export async function verifyPassword(
  secret: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") {
    return false;
  }

  const iterations = Number.parseInt(parts[1], 10);
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (
    !Number.isFinite(iterations) ||
    iterations < 1000 ||
    iterations > 100_000 ||
    salt.length === 0 ||
    expected.length === 0
  ) {
    return false;
  }

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    expected.length * 8
  );

  return constantTimeEqual(new Uint8Array(derivedBits), expected);
}

export function getAuthSecret(env?: PagesEnv): string {
  const val = env?.AUTH_SECRET?.trim();
  if (val && val.length >= 16 && !val.startsWith("your_")) {
    return val;
  }
  return FALLBACK_DEV_SECRET;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSessionToken(
  user: SessionUser,
  env?: PagesEnv
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };

  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getAuthSecret(env));
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payloadB64)
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string,
  env?: PagesEnv
): Promise<SessionUser | null> {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  const [payloadB64, sigB64] = parts;

  try {
    const key = await importHmacKey(getAuthSecret(env));
    const expectedSigBuf = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(payloadB64)
    );
    const expectedSig = new Uint8Array(expectedSigBuf);
    const providedSig = base64UrlToBytes(sigB64);

    if (!constantTimeEqual(expectedSig, providedSig)) {
      return null;
    }

    const parsed = JSON.parse(
      decoder.decode(base64UrlToBytes(payloadB64))
    ) as Partial<SessionPayload>;

    const now = Math.floor(Date.now() / 1000);
    if (
      !parsed ||
      typeof parsed.id !== "string" ||
      typeof parsed.name !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < now
    ) {
      return null;
    }

    const role: UserRole =
      parsed.role === "admin" ||
      parsed.role === "owner" ||
      parsed.role === "worker"
        ? parsed.role
        : "owner";

    return {
      id: parsed.id,
      name: parsed.name,
      phone: typeof parsed.phone === "string" ? parsed.phone : null,
      email: typeof parsed.email === "string" ? parsed.email : null,
      role,
    };
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

export async function getSessionFromRequest(
  request: Request,
  env?: PagesEnv
): Promise<SessionUser | null> {
  const cookies = parseCookies(request.headers.get("cookie"));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token, env);
}

export function buildSessionCookie(token: string, requestUrl?: string): string {
  const isHttps = requestUrl ? requestUrl.startsWith("https://") : false;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearSessionCookie(requestUrl?: string): string {
  const isHttps = requestUrl ? requestUrl.startsWith("https://") : false;
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export const DEMO_ADMIN_USER: SessionUser = {
  id: "user-admin-dhafra",
  name: "Dhafra Admin",
  phone: "+971569366806",
  email: "admin@dhafra.ae",
  role: "admin",
};

export const DEMO_ADMIN_PIN = "4040";
