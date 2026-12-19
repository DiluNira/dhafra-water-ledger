import { getSessionFromRequest } from "../../_lib/auth";
import {
  buildCorsHeaders,
  checkSlidingWindowLimit,
  getRequestClientIp,
  getSql,
  hashRateLimitKey,
  sanitizeText,
  type PagesContext,
} from "../../_lib/db";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_TASKS = new Set(["meter_ocr", "valve_sos"]);
const MAX_REQUEST_BYTES = 1536 * 1024; // 1.5 MB envelope
const MAX_DECODED_IMAGE_BYTES = Math.floor(1.2 * 1024 * 1024); // 1.2 MB image payload
const textEncoder = new TextEncoder();

interface VisionAnalyzeBody {
  imageBase64?: unknown;
  mimeType?: unknown;
  task?: unknown;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

function estimateBase64DecodedBytes(b64: string): number {
  const clean = b64.replace(/\s+/g, "");
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return Math.floor((clean.length * 3) / 4) - padding;
}

function stripDataUrlPrefix(raw: string): string {
  const idx = raw.indexOf("base64,");
  return (idx >= 0 ? raw.slice(idx + 7) : raw).replace(/\s+/g, "");
}

function isRealSecret(val: string | undefined): val is string {
  return Boolean(
    val && val.trim().length > 0 && !val.trim().startsWith("your_")
  );
}

function clampConfidence(val: unknown, fallback = 85): number {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Number(num.toFixed(1))));
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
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
    const contentLength = Number(context.request.headers.get("content-length") || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return Response.json(
        { ok: false, error: "Request payload exceeds 1.5 MB limit." },
        { status: 413, headers: corsHeaders }
      );
    }

    const rawText = await context.request.text();
    if (textEncoder.encode(rawText).byteLength > MAX_REQUEST_BYTES) {
      return Response.json(
        { ok: false, error: "Request payload exceeds 1.5 MB limit." },
        { status: 413, headers: corsHeaders }
      );
    }

    let body: VisionAnalyzeBody;
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return Response.json(
          { ok: false, error: "JSON body must be an object." },
          { status: 400, headers: corsHeaders }
        );
      }
      body = parsed as VisionAnalyzeBody;
    } catch {
      return Response.json(
        { ok: false, error: "Invalid JSON payload." },
        { status: 400, headers: corsHeaders }
      );
    }

    const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return Response.json(
        {
          ok: false,
          error: "mimeType must be image/jpeg, image/png, or image/webp.",
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const task = typeof body.task === "string" ? body.task.trim() : "";
    if (!ALLOWED_TASKS.has(task)) {
      return Response.json(
        { ok: false, error: "task must be meter_ocr or valve_sos." },
        { status: 400, headers: corsHeaders }
      );
    }

    if (typeof body.imageBase64 !== "string" || body.imageBase64.trim().length < 16) {
      return Response.json(
        { ok: false, error: "imageBase64 is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    const cleanBase64 = stripDataUrlPrefix(body.imageBase64.trim());
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      return Response.json(
        { ok: false, error: "imageBase64 must be valid base64 data." },
        { status: 400, headers: corsHeaders }
      );
    }

    const decodedBytes = estimateBase64DecodedBytes(cleanBase64);
    if (decodedBytes <= 0 || decodedBytes > MAX_DECODED_IMAGE_BYTES) {
      return Response.json(
        { ok: false, error: "Image payload exceeds 1.2 MB limit." },
        { status: 413, headers: corsHeaders }
      );
    }

    // Prevent unauthenticated quota-drain on Gemini Vision API (15 req / 60 min per hashed IP)
    const session = await getSessionFromRequest(context.request, context.env);
    if (!session) {
      const ipHash = await hashRateLimitKey(`vision:${getRequestClientIp(context.request)}`);
      const limit = await checkSlidingWindowLimit(getSql(context.env), `vision_anon:${ipHash}`, 15, 60, true);
      if (!limit.allowed) {
        return Response.json(
          { ok: false, error: "Vision demo limit reached (15 requests/hour). Please sign in or try again later." },
          {
            status: 429,
            headers: {
              ...corsHeaders,
              "Retry-After": String(limit.retryAfterSec),
            },
          }
        );
      }
    }

    const apiKey = context.env?.GEMINI_API_KEY?.trim();
    if (!isRealSecret(apiKey)) {
      return Response.json(
        {
          ok: true,
          mode: "client_fallback_required",
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const prompt =
      task === "meter_ocr"
        ? [
            "You are reading a mechanical or digital farm borehole water meter register in cubic metres (m3).",
            "Extract the numeric meter reading (include 1 decimal digit if a red decimal wheel/digit is visible).",
            "Return ONLY strict JSON matching this schema:",
            '{"registerM3": number | null, "confidencePct": number, "rawText": string}',
            "If no readable numbers are visible, set registerM3 to null and confidencePct to 0.",
          ].join(" ")
        : [
            "You are inspecting a photo of a farm irrigation valve, pipe, drip header, or borehole fitting in Al Dhafra, UAE.",
            "Identify the visible fault/leak, recommend the most likely replacement irrigation spare part (e.g. 2-inch Schedule-80 PVC Ball Valve, 50mm HDPE Coupling, 16mm Drip Manifold Valve, Pressure Gauge Seal), and estimate severity.",
            "Return ONLY strict JSON matching this schema:",
            '{"detectedIssue": string, "recommendedPart": string, "severity": "low" | "medium" | "high", "confidencePct": number}',
          ].join(" ");

    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType,
                      data: cleanBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!geminiRes.ok) {
        return Response.json(
          {
            ok: true,
            mode: "client_fallback_required",
            warning: "Live Vision API unavailable; switched to fallback.",
          },
          { status: 200, headers: corsHeaders }
        );
      }

      const geminiJson = (await geminiRes.json()) as GeminiResponsePayload;
      const modelText =
        geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const extracted = extractJsonObject(modelText);

      if (!extracted) {
        return Response.json(
          {
            ok: true,
            mode: "client_fallback_required",
            warning: "Could not parse vision output; switched to fallback.",
          },
          { status: 200, headers: corsHeaders }
        );
      }

      if (task === "meter_ocr") {
        const rawReg = extracted.registerM3;
        const parsedNum =
          typeof rawReg === "number"
            ? rawReg
            : typeof rawReg === "string" && rawReg.trim() !== ""
              ? Number(rawReg)
              : null;
        const registerM3 =
          parsedNum !== null &&
          Number.isFinite(parsedNum) &&
          parsedNum >= 0 &&
          parsedNum <= 10_000_000
            ? Number(parsedNum.toFixed(1))
            : null;
        const confidencePct = clampConfidence(
          extracted.confidencePct,
          registerM3 !== null ? 92 : 0
        );
        const rawTextOut =
          sanitizeText(extracted.rawText, 240) ||
          (registerM3 !== null ? String(registerM3) : "");

        return Response.json(
          {
            ok: true,
            registerM3,
            confidencePct,
            rawText: rawTextOut,
            mode: "gemini_vision_live",
          },
          { status: 200, headers: corsHeaders }
        );
      }

      const sevRaw =
        typeof extracted.severity === "string"
          ? extracted.severity.trim().toLowerCase()
          : "medium";
      const severity: "low" | "medium" | "high" =
        sevRaw === "low" || sevRaw === "medium" || sevRaw === "high"
          ? sevRaw
          : "medium";

      return Response.json(
        {
          ok: true,
          detectedIssue:
            sanitizeText(extracted.detectedIssue, 200) ||
            "Suspected irrigation valve or fitting leak",
          recommendedPart:
            sanitizeText(extracted.recommendedPart, 140) ||
            '2" Schedule-80 PVC Ball Valve',
          severity,
          confidencePct: clampConfidence(extracted.confidencePct, 88),
          mode: "gemini_vision_live",
        },
        { status: 200, headers: corsHeaders }
      );
    } catch {
      return Response.json(
        {
          ok: true,
          mode: "client_fallback_required",
          warning: "Live Vision request timed out; switched to fallback.",
        },
        { status: 200, headers: corsHeaders }
      );
    }
  } catch {
    return Response.json(
      {
        ok: true,
        mode: "client_fallback_required",
      },
      { status: 200, headers: corsHeaders }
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
      headers: {
        ...buildCorsHeaders("POST, OPTIONS", context.request),
        Allow: "POST, OPTIONS",
      },
    }
  );
}
