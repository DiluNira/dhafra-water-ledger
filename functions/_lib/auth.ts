import {
  DEFAULT_ADMIN_WHATSAPP,
  getAdminWhatsAppConfig,
  isConfiguredDatabaseUrl,
  withRlsSql,
  type NeonSql,
  type PagesEnv,
} from "./db";

export type UserRole = "admin" | "owner" | "farmer" | "worker";

export interface SessionUser {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  farmId?: string | null;
}

interface SessionPayload extends SessionUser {
  iat: number;
  exp: number;
}

export class AuthConfigError extends Error {
  constructor(message = "Server auth secret is not configured.") {
    super(message);
    this.name = "AuthConfigError";
  }
}

export function isAuthConfigError(err: unknown): err is AuthConfigError {
  return (
    err instanceof AuthConfigError ||
    (err instanceof Error && err.name === "AuthConfigError")
  );
}

export const SESSION_COOKIE_NAME = "dwl_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100_000;
const MIN_AUTH_SECRET_LENGTH = 32;
// Local demo_fallback secret ONLY — never used when DATABASE_URL is configured.
const FALLBACK_DEV_SECRET = "dhafra_water_ledger_local_demo_only_secret_2026";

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
  const padded =
    str.replace(/-/g, "+").replace(/_/g, "/") +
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

export function constantTimeStringEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  return constantTimeEqual(encoder.encode(a), encoder.encode(b));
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
 * Verifies a plaintext password or PIN against a stored PBKDF2-SHA256 hash.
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

/**
 * Fail-closed AUTH_SECRET resolution:
 * - Whenever DATABASE_URL is configured (neon_live), env.AUTH_SECRET MUST be set
 *   and at least 32 characters long; otherwise throws AuthConfigError (HTTP 500).
 * - Local dev fallback is permitted ONLY when DATABASE_URL is unset (demo_fallback).
 */
export function getAuthSecret(env?: PagesEnv): string {
  const val = env?.AUTH_SECRET?.trim();
  const isValidSecret = Boolean(
    val && val.length >= MIN_AUTH_SECRET_LENGTH && !val.startsWith("your_")
  );

  if (isConfiguredDatabaseUrl(env?.DATABASE_URL)) {
    if (!isValidSecret || !val) {
      throw new AuthConfigError("Server auth secret is not configured.");
    }
    return val;
  }

  if (isValidSecret && val) {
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
  const secret = getAuthSecret(env);
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    farmId: user.farmId ?? null,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };

  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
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
      parsed.role === "farmer" ||
      parsed.role === "worker"
        ? parsed.role
        : "owner";

    return {
      id: parsed.id,
      name: parsed.name,
      phone: typeof parsed.phone === "string" ? parsed.phone : null,
      email: typeof parsed.email === "string" ? parsed.email : null,
      role,
      farmId: typeof parsed.farmId === "string" ? parsed.farmId : null,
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

/**
 * Validates `Authorization: Bearer <AUTH_SECRET>` against the configured AUTH_SECRET.
 * Fails closed when DATABASE_URL is configured and AUTH_SECRET is missing or < 32 chars.
 */
export function isValidBearerSecret(request: Request, env?: PagesEnv): boolean {
  const authHeader = request.headers.get("Authorization")?.trim() ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  if (!provided) return false;
  try {
    const effectiveSecret = getAuthSecret(env);
    return constantTimeStringEqual(provided, effectiveSecret);
  } catch {
    return false;
  }
}

/**
 * Enforces either a valid `dwl_session` cookie or a valid `Authorization: Bearer <AUTH_SECRET>` token.
 */
export async function requireAuthOrBearer(
  request: Request,
  env?: PagesEnv
): Promise<SessionUser | null> {
  const session = await getSessionFromRequest(request, env);
  if (session) return session;
  if (isValidBearerSecret(request, env)) {
    return {
      id: "bearer-admin",
      name: "API Service Admin",
      phone: null,
      email: "admin@dhafra.ae",
      role: "admin",
    };
  }
  return null;
}

export function buildSessionCookie(token: string): string {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ].join("; ");
}

export function buildClearSessionCookie(): string {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Path=/",
    "Max-Age=0",
  ].join("; ");
}

export const DEMO_ADMIN_USER: SessionUser = {
  id: "user-admin-dhafra",
  name: "Super Admin (Platform Owner)",
  phone: DEFAULT_ADMIN_WHATSAPP,
  email: "admin@dhafra.ae",
  role: "admin",
  farmId: null,
};

export const DEMO_MULTI_TENANT_USERS: Array<SessionUser & { passwordHash: string }> = [
  {
    ...DEMO_ADMIN_USER,
    passwordHash: "pbkdf2_sha256$100000$6468616672613230323664656d6f3031$a918132a592608b90d9797475c9b24ac96b8c2ca07daafad3012fe52b9016cd0",
  },
  {
    id: "user-owner-mazrouei",
    name: "Al Mazrouei Farm Owner",
    phone: "+971501112201",
    email: "almazrouei@dhafra.ae",
    role: "owner",
    farmId: "al-mazrouei",
    passwordHash: "pbkdf2_sha256$100000$6468616672613230323664656d6f3031$a918132a592608b90d9797475c9b24ac96b8c2ca07daafad3012fe52b9016cd0",
  },
  {
    id: "user-owner-mansoori",
    name: "Al Mansoori Farm Owner",
    phone: "+971501112202",
    email: "almansoori@dhafra.ae",
    role: "owner",
    farmId: "al-mansoori",
    passwordHash: "pbkdf2_sha256$100000$6468616672613230323664656d6f3031$a918132a592608b90d9797475c9b24ac96b8c2ca07daafad3012fe52b9016cd0",
  },
];

export function getDemoAdminUser(env?: PagesEnv): SessionUser {
  const adminWa = getAdminWhatsAppConfig(env);
  return {
    ...DEMO_ADMIN_USER,
    phone: adminWa.number,
  };
}

/** Salted PBKDF2-SHA256 hash matching db/seed.sql (no plaintext passcode stored). */
export const SEEDED_ADMIN_PASSWORD_HASH =
  "pbkdf2_sha256$100000$4468616672613230323653616c743031$6c84088220d7ba017c4631b57757c521675056b423010674f444b24d36a017dc";

/**
 * Verifies multi-tenant farm ownership for non-admin sessions.
 * Bearer AUTH_SECRET and `admin` role bypass ownership restrictions.
 * Non-admin owners must match `farms.owner_user_id = session.id` in Neon Postgres
 * (or `session.farmId === farmId` in demo_fallback mode).
 */
export async function verifyFarmOwnership(
  farmId: string,
  session: SessionUser,
  hasBearer: boolean,
  sql: NeonSql | null
): Promise<boolean> {
  if (hasBearer || session.role === "admin") {
    return true;
  }
  if (!farmId) {
    return false;
  }
  if (sql) {
    try {
      const [rows] = (await withRlsSql(
        sql,
        { userId: session.id, role: session.role, farmId: session.farmId ?? null },
        (txn) => [
          txn`
            SELECT id, slug, owner_user_id
            FROM farms
            WHERE id = ${farmId} OR slug = ${farmId}
            LIMIT 1
          `,
        ]
      )) as unknown as [Array<{ id: string; slug?: string | null; owner_user_id?: string | null }>];
      if (rows.length === 0) {
        return false;
      }
      return rows[0].owner_user_id === session.id;
    } catch {
      return false;
    }
  }
  return Boolean(session.farmId && session.farmId === farmId);
}
