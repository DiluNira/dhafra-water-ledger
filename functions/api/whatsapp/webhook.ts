import {
  IrrigationMode,
  SalinityTier,
  WorkerLanguage,
  calculateIrrigation,
} from "../../../src/lib/irrigation";
import { formatDailyPushMessage } from "../../../src/lib/messages";
import { LIWA_SPARE_MATCH } from "../../../src/lib/farms";
import { fetchLiwaWeather } from "../../../src/lib/weather";
import {
  buildCorsHeaders,
  getAdminWhatsAppConfig,
  getSql,
  maskPhoneNumber,
  parseDataSource,
  withRlsSql,
  type PagesContext,
} from "../../_lib/db";
import { requireAuthOrBearer } from "../../_lib/auth";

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
  demoOnly?: boolean;
}

const VALID_MODES = new Set<IrrigationMode>(["drip", "bubbler", "flood", "hose"]);
const VALID_SALINITIES = new Set<SalinityTier>(["tap", "low", "medium", "high"]);
const VALID_LANGUAGES = new Set<WorkerLanguage>(["ur", "hi", "ar", "en"]);
const MAX_BODY_BYTES = 64 * 1024;
const textEncoder = new TextEncoder();

// Best-effort per-isolate in-memory ring buffer; production logs persist to Neon `whatsapp_messages`.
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
    val && val.trim().length > 0 && !val.trim().startsWith(placeholderPrefix)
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

function sanitizePhone(input: unknown, fallback: string): string {
  if (typeof input !== "string") return fallback;
  const cleaned = input.replace(/[^\d+\-\s()]/g, "").trim().slice(0, 24);
  return cleaned.length >= 6 ? cleaned : fallback;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const providedHex = signatureHeader.slice(7).trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(providedHex)) {
    return false;
  }
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      textEncoder.encode(appSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign(
      "HMAC",
      key,
      textEncoder.encode(rawBody)
    );
    const expectedHex = Array.from(new Uint8Array(sigBuf), (b) =>
      b.toString(16).padStart(2, "0")
    ).join("");
    return timingSafeEqual(providedHex, expectedHex);
  } catch {
    return false;
  }
}

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("GET, POST, OPTIONS", context?.request),
  });
}

/**
 * Cloudflare Pages Function: Meta WhatsApp Business Cloud API Webhook Verification (GET)
 * Also supports ?mode=logs for inspecting recent webhook events (phone numbers masked when unauthenticated).
 */
export async function onRequestGet(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("GET, POST, OPTIONS", context.request);
  try {
    const { searchParams } = new URL(context.request.url);
    const mode = searchParams.get("hub.mode");
    const token = searchParams.get("hub.verify_token");
    const challenge = searchParams.get("hub.challenge");
    const adminWa = getAdminWhatsAppConfig(context.env);

    if (searchParams.get("mode") === "logs") {
      const session = await requireAuthOrBearer(context.request, context.env);
      const isAuthed = session !== null;
      return Response.json(
        {
          ok: true,
          status: "connected",
          authenticated: isAuthed,
          adminWhatsApp: isAuthed
            ? adminWa.display
            : maskPhoneNumber(adminWa.display),
          adminWaId: isAuthed ? adminWa.waId : "masked",
          count: recentWebhookEvents.length,
          recentEvents: isAuthed
            ? recentWebhookEvents
            : recentWebhookEvents.map((evt) => ({
                ...evt,
                from: maskPhoneNumber(evt.from),
              })),
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const isProdWhatsApp =
      isRealSecret(context.env?.WHATSAPP_TOKEN, "your_") ||
      isRealSecret(context.env?.WHATSAPP_ACCESS_TOKEN, "your_");

    const configuredVerifyToken = context.env?.WHATSAPP_VERIFY_TOKEN?.trim();
    if (isProdWhatsApp && !isRealSecret(configuredVerifyToken, "your_")) {
      return Response.json(
        {
          ok: false,
          error: "WHATSAPP_VERIFY_TOKEN must be configured in production.",
        },
        { status: 500, headers: corsHeaders }
      );
    }

    const expectedToken = isRealSecret(configuredVerifyToken, "your_")
      ? configuredVerifyToken
      : "dhafra_water_verify_2026";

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
          { status: 400, headers: corsHeaders }
        );
      }
      return new Response(safeChallenge, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }

    return Response.json(
      { ok: false, error: "Webhook verification failed" },
      { status: 403, headers: corsHeaders }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Internal verification error" },
      { status: 500, headers: corsHeaders }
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
  const corsHeaders = buildCorsHeaders("GET, POST, OPTIONS", context.request);
  try {
    const contentLength = Number(
      context.request.headers.get("content-length") || 0
    );
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return Response.json(
        { ok: false, error: "Payload exceeds maximum allowed size" },
        { status: 413, headers: corsHeaders }
      );
    }

    const rawText = await context.request.text();
    if (textEncoder.encode(rawText).byteLength > MAX_BODY_BYTES) {
      return Response.json(
        { ok: false, error: "Payload exceeds maximum allowed size" },
        { status: 413, headers: corsHeaders }
      );
    }

    // Enforce Meta X-Hub-Signature-256 HMAC-SHA256 verification whenever WHATSAPP_APP_SECRET is configured
    const appSecret = context.env?.WHATSAPP_APP_SECRET;
    if (isRealSecret(appSecret, "your_")) {
      const signatureHeader = context.request.headers.get(
        "X-Hub-Signature-256"
      );
      const validSig = await verifyMetaSignature(
        rawText,
        signatureHeader,
        appSecret.trim()
      );
      if (!validSig) {
        return Response.json(
          { ok: false, error: "Invalid or missing X-Hub-Signature-256 signature." },
          { status: 401, headers: corsHeaders }
        );
      }
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return Response.json(
        { ok: false, error: "Invalid JSON payload" },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json(
        { ok: false, error: "JSON body must be an object" },
        { status: 400, headers: corsHeaders }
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
        { status: 200, headers: corsHeaders }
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
        { status: 400, headers: corsHeaders }
      );
    }

    if (
      body.mode !== undefined &&
      !VALID_MODES.has(body.mode as IrrigationMode)
    ) {
      return Response.json(
        { ok: false, error: "Invalid irrigation mode" },
        { status: 400, headers: corsHeaders }
      );
    }

    if (
      body.salinity !== undefined &&
      !VALID_SALINITIES.has(body.salinity as SalinityTier)
    ) {
      return Response.json(
        { ok: false, error: "Invalid salinity tier" },
        { status: 400, headers: corsHeaders }
      );
    }

    if (
      body.language !== undefined &&
      !VALID_LANGUAGES.has(body.language as WorkerLanguage)
    ) {
      return Response.json(
        { ok: false, error: "Invalid worker language" },
        { status: 400, headers: corsHeaders }
      );
    }

    const adminWa = getAdminWhatsAppConfig(context.env);
    const metaMessage = changeValue?.messages?.[0];
    const isMetaInbound = Boolean(metaMessage?.from);
    const session = isMetaInbound
      ? null
      : await requireAuthOrBearer(context.request, context.env);
    const isDemoSimulator = !isMetaInbound && session === null;

    const from = sanitizePhone(metaMessage?.from ?? body.from, adminWa.number);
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
      replyText = `*SOS alert logged — broken valve*\nFarm: ${farmName}\n\nNearest spare match (< 60 min · demo catalog):\n• ${LIWA_SPARE_MATCH.supplierName} (${LIWA_SPARE_MATCH.distanceLabel} · ETA ${LIWA_SPARE_MATCH.etaMinutes} min)\n• Part: ${LIWA_SPARE_MATCH.partName} (AED ${LIWA_SPARE_MATCH.priceAed})\n• Neighbor backup: ${LIWA_SPARE_MATCH.neighborBackup}\n\nOwner dashboard notified (${isDemoSimulator ? maskPhoneNumber(adminWa.display) : adminWa.display}). Shut Zone B sub-valve until repair.`;
      dir = "ltr";
    } else if (intent === "ocr") {
      const dailyTotal = calculation.totalDailyLitres;
      const savedToday = Math.max(0, calculation.baselineDailyLitres - dailyTotal);
      replyText = `*Friday meter OCR (simulated)*\nBorehole register: ${registerM3.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m³ (simulated reading)\nExtracted daily flow: ${dailyTotal.toLocaleString()} L (${calculation.grossLitresPerTree} L/palm)\nSimulated savings today: +${savedToday.toLocaleString()} L vs 300 L baseline.\n\nOwner 30-day ledger updated (${isDemoSimulator ? maskPhoneNumber(adminWa.display) : adminWa.display}).`;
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
      demoOnly: isDemoSimulator,
    });

    // Persist to Neon ONLY for verified Meta webhooks or authenticated simulator sessions
    // (never allow unauthenticated simulator payloads to mutate live `real` DB rows).
    const sql = getSql(context.env);
    if (sql && !isDemoSimulator) {
      const requestedSource = parseDataSource(
        body.data_source ?? body.dataSource,
        isMetaInbound ? "real" : "simulated"
      );
      const dataSource = isMetaInbound
        ? requestedSource
        : requestedSource === "real"
          ? "simulated"
          : requestedSource;

      const persistTask = withRlsSql(sql, { role: "admin" }, (txn) => [
        txn`
          INSERT INTO whatsapp_messages (
            id, farm_id, direction, phone, intent, body, reply_text, data_source, created_at
          )
          VALUES (
            ${`${eventId}-in`}, ${farmId}, 'inbound', ${from}, ${intent},
            ${incomingText}, '', ${dataSource}, ${timestamp}
          )
          ON CONFLICT DO NOTHING
        `,
        txn`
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
        demoOnly: isDemoSimulator,
        adminWhatsApp: isDemoSimulator
          ? maskPhoneNumber(adminWa.display)
          : adminWa.display,
        adminWaId: isDemoSimulator ? "masked" : adminWa.waId,
        weather,
        calculation,
        replyText,
        dir,
        metaDispatched,
        timestamp,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Internal webhook processing error" },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "POST") return onRequestPost(context);
  if (method === "OPTIONS") return onRequestOptions(context);
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: buildCorsHeaders("GET, POST, OPTIONS", context.request, {
        Allow: "GET, POST, OPTIONS",
      }),
    }
  );
}
