import { PRODUCTION_ORIGIN, type PagesEnv } from "./_lib/db";

/**
 * Architecture Note (Cloudflare Workers Isolate Memory):
 * The in-memory `rateLimitStore` below lives inside a single Cloudflare Worker
 * isolate and therefore provides best-effort per-isolate rate limiting. Isolates
 * can be evicted or scaled horizontally across PoPs, so counters are not globally
 * synchronized. At production scale, persistent webhook logs and distributed
 * rate-limit counters should be backed by Neon Postgres, Cloudflare KV / Durable
 * Objects, or Cloudflare WAF Rate Limiting Rules.
 */

export interface MiddlewareContext {
  request: Request;
  env?: PagesEnv;
  next: () => Promise<Response>;
  waitUntil?: (promise: Promise<unknown>) => void;
}

const WINDOW_MS = 60_000;
const STRICT_LIMIT = 10;
const API_LIMIT = 60;
const MAX_BODY_BYTES = 64 * 1024; // 64 KB
const MAX_VISION_BODY_BYTES = 1536 * 1024; // 1.5 MB for /api/vision/analyze
const MAX_RATE_BUCKETS = 2000;

const textEncoder = new TextEncoder();

// Best-effort per-isolate sliding-window rate-limit store: key = `${bucket}:${ip}` -> timestamps (ms)
const rateLimitStore = new Map<string, number[]>();

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://api.open-meteo.com https://wa.me",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export const SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(self)",
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
};

export function _resetRateLimiterForTests(): void {
  rateLimitStore.clear();
}

function getClientIp(request: Request): string {
  const cfIp = request.headers.get("CF-Connecting-IP")?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim();
  if (xff) return xff;
  return "unknown";
}

function applySecurityHeaders(
  response: Response,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    headers.set(k, v);
  }
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function checkRateLimit(
  ip: string,
  pathname: string,
  nowMs = Date.now()
): {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetUnixSec: number;
  retryAfterSec: number;
} | null {
  if (!pathname.startsWith("/api/")) return null;

  const isStrict =
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/admin/") ||
    pathname.startsWith("/api/vision/") ||
    pathname.startsWith("/api/translate");
  const bucket = isStrict ? "strict" : "api";
  const limit = isStrict ? STRICT_LIMIT : API_LIMIT;
  const key = `${bucket}:${ip}`;

  const cutoff = nowMs - WINDOW_MS;
  const existing = rateLimitStore.get(key) ?? [];
  const fresh = existing.filter((ts) => ts > cutoff);

  if (fresh.length >= limit) {
    const oldest = fresh[0] ?? nowMs;
    const resetMs = oldest + WINDOW_MS;
    const retryAfterSec = Math.max(1, Math.ceil((resetMs - nowMs) / 1000));
    rateLimitStore.set(key, fresh);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetUnixSec: Math.ceil(resetMs / 1000),
      retryAfterSec,
    };
  }

  fresh.push(nowMs);
  rateLimitStore.set(key, fresh);

  // Bounded eviction to prevent unbounded memory growth under IP-spray DDoS
  if (rateLimitStore.size > MAX_RATE_BUCKETS) {
    for (const [k, timestamps] of rateLimitStore) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
        rateLimitStore.delete(k);
      }
      if (rateLimitStore.size <= MAX_RATE_BUCKETS) break;
    }
  }

  const oldest = fresh[0] ?? nowMs;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - fresh.length),
    resetUnixSec: Math.ceil((oldest + WINDOW_MS) / 1000),
    retryAfterSec: 0,
  };
}

function hasPathTraversal(requestUrl: string, pathname: string): boolean {
  const lowerUrl = requestUrl.toLowerCase();
  if (
    lowerUrl.includes("..") ||
    lowerUrl.includes("%2e%2e") ||
    lowerUrl.includes("%2e.") ||
    lowerUrl.includes(".%2e")
  ) {
    return true;
  }
  try {
    const decoded = decodeURIComponent(pathname);
    if (decoded.includes("..")) return true;
  } catch {
    return true;
  }
  return false;
}

/**
 * Strict CSRF Origin/Referer allowlist:
 * Permits ONLY same-origin, https://dhafra-water-ledger.pages.dev, or local dev
 * (localhost / 127.0.0.1). Arbitrary *.pages.dev subdomains are explicitly rejected.
 */
function isAllowedOrigin(originOrReferer: string, requestUrl: URL): boolean {
  try {
    const parsed = new URL(originOrReferer);
    if (parsed.origin === requestUrl.origin) return true;
    if (parsed.origin === PRODUCTION_ORIGIN) return true;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const { request } = context;
  const method = request.method.toUpperCase();
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return applySecurityHeaders(
      Response.json({ ok: false, error: "Malformed request URL." }, { status: 400 })
    );
  }

  const pathname = url.pathname;

  // 1. Block path traversal attempts on all routes
  if (hasPathTraversal(request.url, pathname)) {
    return applySecurityHeaders(
      Response.json(
        { ok: false, error: "Invalid request path." },
        { status: 400 }
      )
    );
  }

  // 2. Per-IP sliding-window rate limiting on /api/* (skip OPTIONS preflight)
  let rateHeaders: Record<string, string> | undefined;
  if (pathname.startsWith("/api/") && method !== "OPTIONS") {
    const ip = getClientIp(request);
    const rl = checkRateLimit(ip, pathname);
    if (rl) {
      rateHeaders = {
        "X-RateLimit-Limit": String(rl.limit),
        "X-RateLimit-Remaining": String(rl.remaining),
        "X-RateLimit-Reset": String(rl.resetUnixSec),
      };
      if (!rl.allowed) {
        return applySecurityHeaders(
          Response.json(
            {
              ok: false,
              error: "Too many requests. Please slow down and try again shortly.",
            },
            {
              status: 429,
              headers: {
                ...rateHeaders,
                "Retry-After": String(rl.retryAfterSec),
              },
            }
          )
        );
      }
    }
  }

  // 3. Request hygiene & CSRF guard on state-changing API requests
  const isStateChanging =
    method === "POST" || method === "PATCH" || method === "PUT" || method === "DELETE";

  if (pathname.startsWith("/api/") && isStateChanging) {
    // Origin / Referer CSRF guard (allow requests with no Origin header)
    const originHeader = request.headers.get("Origin")?.trim();
    const refererHeader = request.headers.get("Referer")?.trim();
    if (originHeader) {
      if (!isAllowedOrigin(originHeader, url)) {
        return applySecurityHeaders(
          Response.json(
            { ok: false, error: "Forbidden request origin." },
            { status: 403, headers: rateHeaders }
          )
        );
      }
    } else if (refererHeader) {
      if (!isAllowedOrigin(refererHeader, url)) {
        return applySecurityHeaders(
          Response.json(
            { ok: false, error: "Forbidden request referer." },
            { status: 403, headers: rateHeaders }
          )
        );
      }
    }

    // Enforce Content-Type: application/json and <= 64 KB body on POST/PATCH/PUT
    if (method === "POST" || method === "PATCH" || method === "PUT") {
      const contentType = request.headers.get("Content-Type")?.toLowerCase() ?? "";
      if (!contentType.includes("application/json")) {
        return applySecurityHeaders(
          Response.json(
            {
              ok: false,
              error: "Content-Type must be application/json.",
            },
            { status: 415, headers: rateHeaders }
          )
        );
      }

      const isVisionRoute = pathname === "/api/vision/analyze";
      const maxBodyBytes = isVisionRoute ? MAX_VISION_BODY_BYTES : MAX_BODY_BYTES;
      const limitLabel = isVisionRoute ? "1.5 MB" : "64 KB";

      const contentLength = Number(request.headers.get("Content-Length") || 0);
      if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
        return applySecurityHeaders(
          Response.json(
            { ok: false, error: `Request payload exceeds ${limitLabel} limit.` },
            { status: 413, headers: rateHeaders }
          )
        );
      }

      try {
        const cloned = request.clone();
        const raw = await cloned.text();
        if (textEncoder.encode(raw).byteLength > maxBodyBytes) {
          return applySecurityHeaders(
            Response.json(
              { ok: false, error: `Request payload exceeds ${limitLabel} limit.` },
              { status: 413, headers: rateHeaders }
            )
          );
        }
      } catch {
        // Ignore clone/read issues and let downstream handler decide
      }
    }
  }

  // 4. Forward request and apply strict security + rate-limit headers on every response
  const response = await context.next();
  return applySecurityHeaders(response, rateHeaders);
}
