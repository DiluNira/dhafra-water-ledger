import {
  IrrigationMode,
  SalinityTier,
  WorkerLanguage,
  calculateIrrigation,
} from "../../../src/lib/irrigation";
import { formatDailyPushMessage } from "../../../src/lib/messages";
import {
  ADMIN_WHATSAPP_DISPLAY,
  ADMIN_WHATSAPP_NUMBER,
  ADMIN_WHATSAPP_WA_ID,
  LIWA_SPARE_MATCH,
} from "../../../src/lib/farms";
import { fetchLiwaWeather } from "../../../src/lib/weather";
import { getSql, parseDataSource } from "../../_lib/db";

interface PagesContext {
  request: Request;
  env: Record<string, string | undefined>;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export interface WebhookLogEntry {
  id: string;
  timestamp: string;
  from: string;
  incomingText: string;
  intent: "sos" | "ocr" | "runtime";
  runtimeMinutes: number;
  et0: number;
  replyText: string;
  metaDispatched: boolean;
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
};

const VALID_MODES = new Set<IrrigationMode>(["drip", "bubbler", "flood"]);
const VALID_SALINITIES = new Set<SalinityTier>(["low", "medium", "high"]);
const VALID_LANGUAGES = new Set<WorkerLanguage>(["ur", "hi", "ar", "en"]);
const MAX_BODY_BYTES = 64 * 1024;
const textEncoder = new TextEncoder();

const recentWebhookEvents: WebhookLogEntry[] = [];

function recordEvent(entry: WebhookLogEntry) {
  recentWebhookEvents.unshift(entry);
  if (recentWebhookEvents.length > 50) {
    recentWebhookEvents.length = 50;
  }
}

function isRealSecret(
  val: string | undefined,
  placeholderPrefix: string
): val is string {
  return Boolean(
    val && val.trim().length > 0 && !val.startsWith(placeholderPrefix)
  );
}

/**
 * Strips HTML tags (including unclosed tags), angle brackets, control characters,
 * and script-like patterns from echoed user strings.
 */
function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>?/g, "")
    .replace(/[<>]/g, "")
    .replace(/javascript:/gi, "")
    .trim()
    .slice(0, maxLen);
}

function sanitizePhone(input: unknown): string {
  if (typeof input !== "string") return ADMIN_WHATSAPP_NUMBER;
  const cleaned = input.replace(/[^\d+\-\s()]/g, "").trim().slice(0, 24);
  return cleaned.length >= 6 ? cleaned : ADMIN_WHATSAPP_NUMBER;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

/**
 * Cloudflare Pages Function: Meta WhatsApp Business Cloud API Webhook Verification (GET)
 * Also supports ?mode=logs for inspecting recent webhook events.
 */
export async function onRequestGet(context: PagesContext) {
  try {
    const { searchParams } = new URL(context.request.url);
    const mode = searchParams.get("hub.mode");
    const token = searchParams.get("hub.verify_token");
    const challenge = searchParams.get("hub.challenge");

    if (searchParams.get("mode") === "logs") {
      return Response.json(
        {
          ok: true,
          status: "connected",
          adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
          adminWaId: ADMIN_WHATSAPP_WA_ID,
          count: recentWebhookEvents.length,
          recentEvents: recentWebhookEvents,
        },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    const expectedToken =
      context.env?.WHATSAPP_VERIFY_TOKEN || "dhafra_water_verify_2026";

    if (
      mode === "subscribe" &&
      token !== null &&
      timingSafeEqual(token, expectedToken) &&
      challenge !== null
    ) {
      const safeChallenge = challenge
        .replace(/[^a-zA-Z0-9._-]/g, "")
        .slice(0, 128);
      if (safeChallenge.length === 0 || safeChallenge !== challenge) {
        return Response.json(
          { ok: false, error: "Invalid hub.challenge format" },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return new Response(safeChallenge, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }

    return Response.json(
      { ok: false, error: "Webhook verification failed" },
      { status: 403, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Internal verification error" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          from?: string;
          type?: string;
          text?: { body?: string };
          image?: { caption?: string };
        }>;
        statuses?: Array<Record<string, unknown>>;
      };
    }>;
  }>;
  from?: string;
  text?: string;
  type?: string;
  farmId?: string;
  farmName?: string;
  palmCount?: number;
  mode?: string;
  salinity?: string;
  language?: string;
  registerM3?: number;
  dataSource?: string;
  data_source?: string;
}

function detectIntent(
  text: string,
  msgType: string
): "sos" | "ocr" | "runtime" {
  const lower = text.toLowerCase();
  if (
    lower.includes("sos") ||
    lower.includes("valve") ||
    lower.includes("broken") ||
    lower.includes("leak") ||
    lower.includes("crack") ||
    text.includes("كسر") ||
    text.includes("خراب") ||
    text.includes("ٹوٹا")
  ) {
    return "sos";
  }
  if (
    msgType === "image" ||
    lower.includes("ocr") ||
    lower.includes("meter") ||
    lower.includes("photo") ||
    text.includes("عداد") ||
    text.includes("میٹر")
  ) {
    return "ocr";
  }
  return "runtime";
}

/**
 * Cloudflare Pages Function: Meta WhatsApp Business Cloud API Incoming Webhook & Simulator Handler (POST)
 */
export async function onRequestPost(context: PagesContext) {
  try {
    const contentLength = Number(
      context.request.headers.get("content-length") || 0
    );
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return Response.json(
        { ok: false, error: "Payload exceeds maximum allowed size" },
        { status: 413, headers: CORS_HEADERS }
      );
    }

    const rawText = await context.request.text();
    if (textEncoder.encode(rawText).byteLength > MAX_BODY_BYTES) {
      return Response.json(
        { ok: false, error: "Payload exceeds maximum allowed size" },
        { status: 413, headers: CORS_HEADERS }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return Response.json(
        { ok: false, error: "Invalid JSON payload" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json(
        { ok: false, error: "JSON body must be an object" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const body = parsed as MetaWebhookBody;
    const changeValue = body.entry?.[0]?.changes?.[0]?.value;

    // Acknowledge Meta delivery/read status webhooks cleanly without generating replies
    if (
      changeValue &&
      Array.isArray(changeValue.statuses) &&
      (!changeValue.messages || changeValue.messages.length === 0)
    ) {
      return Response.json(
        { ok: true, ignored: true, reason: "status_update" },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    if (
      body.palmCount !== undefined &&
      (typeof body.palmCount !== "number" ||
        !Number.isFinite(body.palmCount) ||
        body.palmCount < 1 ||
        body.palmCount > 10000)
    ) {
      return Response.json(
        { ok: false, error: "palmCount must be a number between 1 and 10000" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (
      body.mode !== undefined &&
      !VALID_MODES.has(body.mode as IrrigationMode)
    ) {
      return Response.json(
        { ok: false, error: "Invalid irrigation mode" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (
      body.salinity !== undefined &&
      !VALID_SALINITIES.has(body.salinity as SalinityTier)
    ) {
      return Response.json(
        { ok: false, error: "Invalid salinity tier" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (
      body.language !== undefined &&
      !VALID_LANGUAGES.has(body.language as WorkerLanguage)
    ) {
      return Response.json(
        { ok: false, error: "Invalid worker language" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const metaMessage = changeValue?.messages?.[0];
    const from = sanitizePhone(metaMessage?.from ?? body.from);
    const msgType =
      sanitizeText(metaMessage?.type ?? body.type ?? "text", 32) || "text";
    const incomingText =
      sanitizeText(
        metaMessage?.text?.body ??
          metaMessage?.image?.caption ??
          body.text ??
          "6:00 AM runtime request",
        1000
      ) || "6:00 AM runtime request";

    const farmId = sanitizeText(body.farmId, 80) || null;
    const farmName =
      sanitizeText(body.farmName, 140) ||
      "Al Mazrouei Date Farm — Mezaira'a, Liwa";
    const palmCount =
      typeof body.palmCount === "number" ? Math.round(body.palmCount) : 313;
    const mode: IrrigationMode = (body.mode as IrrigationMode) || "drip";
    const salinity: SalinityTier = (body.salinity as SalinityTier) || "high";
    const language: WorkerLanguage = (body.language as WorkerLanguage) || "ur";
    const registerM3 =
      typeof body.registerM3 === "number" &&
      Number.isFinite(body.registerM3) &&
      body.registerM3 > 0 &&
      body.registerM3 < 1000000
        ? Number(body.registerM3.toFixed(1))
        : 4892.4;

    const weather = await fetchLiwaWeather();
    const calculation = calculateIrrigation({
      et0: weather.et0,
      palmCount,
      mode,
      salinity,
    });

    const intent = detectIntent(incomingText, msgType);

    let replyText = "";
    let dir: "rtl" | "ltr" = "ltr";

    if (intent === "sos") {
      replyText = `*SOS alert logged — broken valve*\nFarm: ${farmName}\n\nNearest spare match (< 60 min):\n• ${LIWA_SPARE_MATCH.supplierName} (${LIWA_SPARE_MATCH.distanceLabel} · ETA ${LIWA_SPARE_MATCH.etaMinutes} min)\n• Part: ${LIWA_SPARE_MATCH.partName} (AED ${LIWA_SPARE_MATCH.priceAed})\n• Neighbor backup: ${LIWA_SPARE_MATCH.neighborBackup}\n\nOwner dashboard notified (${ADMIN_WHATSAPP_DISPLAY}). Shut Zone B sub-valve until repair.`;
      dir = "ltr";
    } else if (intent === "ocr") {
      const dailyTotal = calculation.totalDailyLitres;
      const savedToday = Math.max(0, calculation.baselineDailyLitres - dailyTotal);
      replyText = `*Friday meter OCR (simulated)*\nBorehole register: ${registerM3.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m³ (simulated reading)\nExtracted daily flow: ${dailyTotal.toLocaleString()} L (${calculation.grossLitresPerTree} L/palm)\nSimulated savings today: +${savedToday.toLocaleString()} L vs 300 L baseline.\n\nOwner 30-day ledger updated (${ADMIN_WHATSAPP_DISPLAY}).`;
      dir = "ltr";
    } else {
      const formatted = formatDailyPushMessage({
        farmName,
        palmCount,
        mode,
        salinity,
        language,
        calc: calculation,
        et0: weather.et0,
        tempMax: weather.tempMax,
      });
      replyText = formatted.text;
      dir = formatted.dir;
    }

    let metaDispatched = false;
    const token =
      context.env?.WHATSAPP_ACCESS_TOKEN || context.env?.WHATSAPP_TOKEN;
    const phoneNumberId = context.env?.WHATSAPP_PHONE_NUMBER_ID;

    if (
      isRealSecret(token, "your_") &&
      isRealSecret(phoneNumberId, "your_") &&
      metaMessage?.from
    ) {
      try {
        const graphRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: from,
              type: "text",
              text: { body: replyText },
            }),
            signal: AbortSignal.timeout(4000),
          }
        );
        metaDispatched = graphRes.ok;
      } catch {
        metaDispatched = false;
      }
    }

    const timestamp = new Date().toISOString();
    const eventId = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    recordEvent({
      id: eventId,
      timestamp,
      from,
      incomingText,
      intent,
      runtimeMinutes: calculation.runtimeMinutes,
      et0: weather.et0,
      replyText,
      metaDispatched,
    });

    // Asynchronously persist inbound/outbound WhatsApp events to Neon when DATABASE_URL is configured
    const sql = getSql(context.env);
    if (sql) {
      const dataSource = parseDataSource(
        body.data_source ?? body.dataSource,
        metaMessage?.from ? "real" : "simulated"
      );
      const persistTask = Promise.all([
        sql`
          INSERT INTO whatsapp_messages (
            id, farm_id, direction, phone, intent, body, reply_text, data_source, created_at
          )
          VALUES (
            ${`${eventId}-in`}, ${farmId}, 'inbound', ${from}, ${intent},
            ${incomingText}, '', ${dataSource}, ${timestamp}
          )
          ON CONFLICT DO NOTHING
        `,
        sql`
          INSERT INTO whatsapp_messages (
            id, farm_id, direction, phone, intent, body, reply_text, data_source, created_at
          )
          VALUES (
            ${`${eventId}-out`}, ${farmId}, 'outbound', ${from}, ${intent},
            ${replyText}, ${replyText}, ${dataSource}, ${timestamp}
          )
          ON CONFLICT DO NOTHING
        `,
      ]).catch(() => {
        // Non-blocking persistence: never fail the webhook response on DB hiccups
      });

      if (typeof context.waitUntil === "function") {
        context.waitUntil(persistTask);
      }
    }

    return Response.json(
      {
        ok: true,
        intent,
        adminWhatsApp: ADMIN_WHATSAPP_DISPLAY,
        adminWaId: ADMIN_WHATSAPP_WA_ID,
        weather,
        calculation,
        replyText,
        dir,
        metaDispatched,
        timestamp,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Internal webhook processing error" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "POST") return onRequestPost(context);
  if (method === "OPTIONS") return onRequestOptions();
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: {
        ...CORS_HEADERS,
        Allow: "GET, POST, OPTIONS",
      },
    }
  );
}
