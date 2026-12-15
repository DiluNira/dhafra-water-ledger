import { neon, NeonQueryFunction } from "@neondatabase/serverless";

export type DataSource = "real" | "test" | "simulated";

export interface PagesEnv {
  DATABASE_URL?: string;
  AUTH_SECRET?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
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

export function buildCorsHeaders(
  methods: string,
  extra: Record<string, string> = {}
): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...extra,
  };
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
