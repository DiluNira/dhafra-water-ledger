import { constantTimeStringEqual } from "../../_lib/auth";
import {
  buildCorsHeaders,
  getDatabaseMode,
  getSql,
  withRlsSql,
  type PagesContext,
} from "../../_lib/db";
import { PRELOADED_FARMS } from "../../../src/lib/farms";
import {
  calculateIrrigation,
  type IrrigationMode,
  type SalinityTier,
  type WorkerLanguage,
} from "../../../src/lib/irrigation";
import { formatDailyPushMessage } from "../../../src/lib/messages";
import { fetchLiwaWeather } from "../../../src/lib/weather";

interface CronFarmRow {
  id: string;
  name: string;
  short_name?: string;
  palm_count: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  worker_name: string;
  worker_phone: string;
  data_source: string;
}

interface FarmDispatchSummary {
  farmId: string;
  farmName: string;
  language: WorkerLanguage;
  runtimeMinutes: number;
  totalDailyLitres: number;
  dailySavedLitres: number;
  messagePreview: string;
  dispatched: boolean;
  deliveryMode: "meta_cloud_live" | "sandbox_dry_run";
  error?: string;
}

function isRealSecret(val: string | undefined): val is string {
  return Boolean(
    val && val.trim().length > 0 && !val.trim().startsWith("your_")
  );
}

function normalizeWaDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("POST, OPTIONS", context?.request),
  });
}

/**
 * Automated 06:00 AM UAE (02:00 UTC) Daily Irrigation Dispatch Endpoint.
 * Protected strictly by `Authorization: Bearer <CRON_SECRET>` (fail-closed 401).
 */
export async function onRequestPost(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("POST, OPTIONS", context.request);

  try {
    const configuredSecret = context.env?.CRON_SECRET?.trim();
    const authHeader = context.request.headers.get("Authorization")?.trim() ?? "";
    const providedToken = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (
      !isRealSecret(configuredSecret) ||
      !providedToken ||
      !constantTimeStringEqual(providedToken, configuredSecret)
    ) {
      return Response.json(
        { ok: false, error: "Unauthorized: valid CRON_SECRET bearer token required." },
        { status: 401, headers: corsHeaders }
      );
    }

    const weather = await fetchLiwaWeather();
    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    let farms: CronFarmRow[] = [];
    if (sql) {
      const [rows] = await withRlsSql(sql, { role: "admin" }, (txn) => [
        txn`
          SELECT id, name, short_name, palm_count, mode, salinity, language,
                 worker_name, worker_phone, data_source
          FROM farms
          WHERE data_source != 'test'
          ORDER BY created_at ASC
        `,
      ]);
      farms = (rows ?? []) as unknown as CronFarmRow[];
    } else {
      farms = PRELOADED_FARMS.filter((f) => f.dataSource !== "test").map((f) => ({
        id: f.id,
        name: f.name,
        short_name: f.shortName,
        palm_count: f.palmCount,
        mode: f.mode,
        salinity: f.salinity,
        language: f.language,
        worker_name: f.workerName,
        worker_phone: f.workerPhone,
        data_source: f.dataSource,
      }));
    }

    const waToken =
      context.env?.WHATSAPP_TOKEN?.trim() ||
      context.env?.WHATSAPP_ACCESS_TOKEN?.trim();
    const waPhoneId = context.env?.WHATSAPP_PHONE_NUMBER_ID?.trim();
    const liveWhatsAppReady = isRealSecret(waToken) && isRealSecret(waPhoneId);

    const results: FarmDispatchSummary[] = [];
    let dispatchedCount = 0;

    for (const farm of farms) {
      const calc = calculateIrrigation({
        et0: weather.et0,
        palmCount: Math.max(1, Number(farm.palm_count) || 1),
        mode: farm.mode,
        salinity: farm.salinity,
      });

      const msg = formatDailyPushMessage({
        farmName: farm.short_name || farm.name,
        palmCount: Math.max(1, Number(farm.palm_count) || 1),
        language: farm.language,
        mode: farm.mode,
        salinity: farm.salinity,
        et0: weather.et0,
        tempMax: weather.tempMax,
        calc,
      });

      let dispatched = false;
      let dispatchError: string | undefined;

      if (liveWhatsAppReady && waToken && waPhoneId) {
        const toDigits = normalizeWaDigits(farm.worker_phone);
        if (toDigits.length >= 7) {
          try {
            const metaRes = await fetch(
              `https://graph.facebook.com/v21.0/${encodeURIComponent(waPhoneId)}/messages`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${waToken}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  messaging_product: "whatsapp",
                  to: toDigits,
                  type: "text",
                  text: { body: msg.text },
                }),
              }
            );
            if (metaRes.ok) {
              dispatched = true;
              dispatchedCount += 1;
            } else {
              dispatchError = `Meta API HTTP ${metaRes.status}`;
            }
          } catch {
            dispatchError = "Meta WhatsApp dispatch request failed";
          }
        } else {
          dispatchError = "Invalid worker phone number";
        }
      }

      results.push({
        farmId: farm.id,
        farmName: farm.name,
        language: farm.language,
        runtimeMinutes: calc.runtimeMinutes,
        totalDailyLitres: calc.totalDailyLitres,
        dailySavedLitres: calc.dailySavedLitres,
        messagePreview: msg.text,
        dispatched,
        deliveryMode: liveWhatsAppReady ? "meta_cloud_live" : "sandbox_dry_run",
        ...(dispatchError ? { error: dispatchError } : {}),
      });
    }

    return Response.json(
      {
        ok: true,
        database,
        dispatchMode: liveWhatsAppReady ? "meta_cloud_live" : "sandbox_dry_run",
        scheduleUtc: "0 2 * * *",
        scheduleUaeGst: "06:00 AM GST",
        dispatchedAt: new Date().toISOString(),
        weather: {
          et0: weather.et0,
          tempMax: weather.tempMax,
          source: weather.source,
        },
        farmCount: results.length,
        dispatchedCount,
        dispatches: results,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to run daily irrigation dispatch." },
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
      headers: {
        ...buildCorsHeaders("POST, OPTIONS", context.request),
        Allow: "POST, OPTIONS",
      },
    }
  );
}
