import { getSessionFromRequest } from "../_lib/auth";
import {
  PagesContext,
  buildCorsHeaders,
  checkSlidingWindowLimit,
  getRequestClientIp,
  getSql,
  hashRateLimitKey,
  parseJsonBody,
  sanitizeText,
} from "../_lib/db";

type SupportedLang = "ur" | "hi" | "ar" | "en";

interface TranslateRequestBody {
  text?: string;
  targetLang?: string;
  sourceLang?: string;
}

const VALID_LANGS = new Set<SupportedLang>(["ur", "hi", "ar", "en"]);

const LANG_NAMES: Record<SupportedLang, string> = {
  ur: "natural Pakistani/UAE agricultural Urdu (اردو) in Nastaliq/Arabic script",
  hi: "natural Indian/UAE agricultural Hindi (हिन्दी) in Devanagari script",
  ar: "natural Emirati Gulf Arabic (العربية)",
  en: "clear, simple English",
};

async function translateViaGoogleCloud(
  text: string,
  targetLang: SupportedLang,
  sourceLang: SupportedLang,
  apiKey: string
): Promise<string | null> {
  const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      q: text,
      target: targetLang,
      source: sourceLang,
      format: "text",
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    data?: { translations?: Array<{ translatedText?: string }> };
  } | null;
  const translated = data?.data?.translations?.[0]?.translatedText?.trim();
  return translated || null;
}

async function translateViaGeminiFlash(
  text: string,
  targetLang: SupportedLang,
  apiKey: string
): Promise<string | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = [
    `Translate the following short date-palm farm irrigation WhatsApp instruction into ${LANG_NAMES[targetLang]}.`,
    "Rules:",
    "- Keep all numbers, times (like 06:00 AM), units (min, L, m³), emojis, and farm names accurate.",
    "- Use simple, respectful, everyday wording that farm workers in Al Dhafra, UAE understand immediately.",
    "- Output ONLY the translated message text with no quotes, markdown fences, or explanations.",
    "",
    text,
  ].join("\n");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.15, maxOutputTokens: 512 },
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null;
  const translated =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  return translated || null;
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
    const parsed = await parseJsonBody<TranslateRequestBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: corsHeaders }
      );
    }

    const text = sanitizeText(parsed.data.text, 1500);
    if (!text) {
      return Response.json(
        { ok: false, error: "Text to translate is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    const targetRaw = sanitizeText(parsed.data.targetLang, 8).toLowerCase();
    const sourceRaw = sanitizeText(parsed.data.sourceLang || "en", 8).toLowerCase();
    const targetLang: SupportedLang = VALID_LANGS.has(targetRaw as SupportedLang)
      ? (targetRaw as SupportedLang)
      : "ur";
    const sourceLang: SupportedLang = VALID_LANGS.has(sourceRaw as SupportedLang)
      ? (sourceRaw as SupportedLang)
      : "en";

    if (targetLang === sourceLang) {
      return Response.json(
        {
          ok: true,
          translatedText: text,
          targetLang,
          mode: "passthrough",
          provider: "none",
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // Prevent unauthenticated quota-drain on live translation API (15 req / 60 min per hashed IP)
    const session = await getSessionFromRequest(context.request, context.env);
    if (!session) {
      const ipHash = await hashRateLimitKey(`translate:${getRequestClientIp(context.request)}`);
      const limit = await checkSlidingWindowLimit(getSql(context.env), `translate_anon:${ipHash}`, 15, 60, true);
      if (!limit.allowed) {
        return Response.json(
          { ok: false, error: "Translation demo limit reached (15 requests/hour). Please sign in or try again later." },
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

    // Strictly use dedicated TRANSLATE_API_KEY (separate from GEMINI_API_KEY)
    const translateKey = context.env?.TRANSLATE_API_KEY?.trim() ?? "";
    if (!translateKey || translateKey.startsWith("your_")) {
      return Response.json(
        {
          ok: true,
          translatedText: text,
          targetLang,
          mode: "static_fallback",
          provider: "none",
          note: "Set TRANSLATE_API_KEY in Cloudflare Pages to enable live API translation.",
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // Try Google Cloud Translation v2 first, then Gemini Flash with the same dedicated TRANSLATE_API_KEY
    const cloudResult = await translateViaGoogleCloud(
      text,
      targetLang,
      sourceLang,
      translateKey
    );
    if (cloudResult) {
      return Response.json(
        {
          ok: true,
          translatedText: cloudResult,
          targetLang,
          mode: "live_api",
          provider: "google_translate_v2",
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const geminiResult = await translateViaGeminiFlash(
      text,
      targetLang,
      translateKey
    );
    if (geminiResult) {
      return Response.json(
        {
          ok: true,
          translatedText: geminiResult,
          targetLang,
          mode: "live_api",
          provider: "gemini_translate",
        },
        { status: 200, headers: corsHeaders }
      );
    }

    return Response.json(
      {
        ok: true,
        translatedText: text,
        targetLang,
        mode: "static_fallback",
        provider: "fallback",
        note: "Live translation service temporarily unavailable; using built-in verified copy.",
      },
      { status: 200, headers: corsHeaders }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Unable to process translation request." },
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
