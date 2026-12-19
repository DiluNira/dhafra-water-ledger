import { isValidBearerSecret, requireAuthOrBearer, verifyFarmOwnership } from "../_lib/auth";
import {
  PRELOADED_FARMS,
  getInitialOcrRecords,
} from "../../src/lib/farms";
import {
  DataSource,
  PagesContext,
  VALID_DATA_SOURCES,
  buildCorsHeaders,
  getDatabaseMode,
  getSql,
  parseDataSource,
  parseJsonBody,
  sanitizeText,
  withRlsSql,
} from "../_lib/db";

const CORS_HEADERS = buildCorsHeaders("GET, POST, OPTIONS");

interface MeterReadingRecord {
  id: string;
  farm_id: string;
  meter_id: string;
  register_m3: number;
  pumped_litres: number;
  saved_litres: number;
  source: string;
  data_source: DataSource;
  recorded_at: string;
}

interface CreateMeterReadingBody {
  farmId?: string;
  farm_id?: string;
  meterId?: string;
  meter_id?: string;
  registerM3?: number;
  register_m3?: number;
  pumpedLitres?: number;
  pumped_litres?: number;
  savedLitres?: number;
  saved_litres?: number;
  source?: string;
  dataSource?: string;
  data_source?: string;
}

function getFallbackReadings(farmId?: string | null): MeterReadingRecord[] {
  const targetFarms = farmId
    ? PRELOADED_FARMS.filter((f) => f.id === farmId)
    : PRELOADED_FARMS;

  const out: MeterReadingRecord[] = [];
  for (const farm of targetFarms) {
    for (const r of getInitialOcrRecords(farm)) {
      out.push({
        id: r.id,
        farm_id: r.farmId,
        meter_id: r.meterId,
        register_m3: r.registerM3,
        pumped_litres: r.dailyFlowLitres,
        saved_litres: r.savedLitres,
        source: r.source,
        data_source: farm.dataSource,
        recorded_at: "2026-12-11T07:15:00.000Z",
      });
    }
  }
  return out;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext) {
  try {
    const url = new URL(context.request.url);
    const farmId = sanitizeText(url.searchParams.get("farmId") ?? "", 80) || null;
    const dataSourceParam = url.searchParams.get("data_source");

    if (
      dataSourceParam !== null &&
      dataSourceParam !== "" &&
      !VALID_DATA_SOURCES.has(dataSourceParam as DataSource)
    ) {
      return Response.json(
        { ok: false, error: "Invalid data_source filter." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const session = await requireAuthOrBearer(context.request, context.env);
    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    if (sql) {
      const rlsCtx = session
        ? { userId: session.id, role: session.role, farmId: session.farmId ?? null }
        : { userId: null, role: "public", farmId: null };
      const [rawRows] = await withRlsSql(sql, rlsCtx, (txn) => [
        farmId && dataSourceParam
          ? txn`
              SELECT id, farm_id, meter_id, register_m3, pumped_litres, saved_litres,
                     source, data_source, recorded_at
              FROM meter_readings
              WHERE farm_id = ${farmId} AND data_source = ${dataSourceParam}
              ORDER BY recorded_at DESC
              LIMIT 50
            `
          : farmId
            ? txn`
                SELECT id, farm_id, meter_id, register_m3, pumped_litres, saved_litres,
                       source, data_source, recorded_at
                FROM meter_readings
                WHERE farm_id = ${farmId}
                ORDER BY recorded_at DESC
                LIMIT 50
              `
            : dataSourceParam
              ? txn`
                  SELECT id, farm_id, meter_id, register_m3, pumped_litres, saved_litres,
                         source, data_source, recorded_at
                  FROM meter_readings
                  WHERE data_source = ${dataSourceParam}
                  ORDER BY recorded_at DESC
                  LIMIT 100
                `
              : txn`
                  SELECT id, farm_id, meter_id, register_m3, pumped_litres, saved_litres,
                         source, data_source, recorded_at
                  FROM meter_readings
                  ORDER BY recorded_at DESC
                  LIMIT 100
                `,
      ]);
      const rows = rawRows as unknown as MeterReadingRecord[];

      return Response.json(
        { ok: true, database, count: rows.length, readings: rows },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    let readings = getFallbackReadings(farmId);
    if (dataSourceParam) {
      readings = readings.filter((r) => r.data_source === dataSourceParam);
    }

    return Response.json(
      { ok: true, database, count: readings.length, readings },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to load meter readings." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestPost(context: PagesContext) {
  try {
    const auth = await requireAuthOrBearer(context.request, context.env);
    if (!auth) {
      return Response.json(
        { ok: false, error: "Authentication required." },
        { status: 401, headers: CORS_HEADERS }
      );
    }
    const parsed = await parseJsonBody<CreateMeterReadingBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: CORS_HEADERS }
      );
    }

    const body = parsed.data;
    const farmId = sanitizeText(body.farmId ?? body.farm_id, 80);
    if (!farmId) {
      return Response.json(
        { ok: false, error: "farmId is required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const registerRaw = body.registerM3 ?? body.register_m3;
    const pumpedRaw = body.pumpedLitres ?? body.pumped_litres;
    const savedRaw = body.savedLitres ?? body.saved_litres ?? 0;

    if (
      typeof registerRaw !== "number" ||
      !Number.isFinite(registerRaw) ||
      registerRaw < 0 ||
      registerRaw > 10_000_000
    ) {
      return Response.json(
        { ok: false, error: "registerM3 must be a valid non-negative number." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (
      typeof pumpedRaw !== "number" ||
      !Number.isFinite(pumpedRaw) ||
      pumpedRaw < 0 ||
      pumpedRaw > 50_000_000
    ) {
      return Response.json(
        { ok: false, error: "pumpedLitres must be a valid non-negative number." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const savedLitres =
      typeof savedRaw === "number" && Number.isFinite(savedRaw) && savedRaw >= 0
        ? Math.round(savedRaw)
        : 0;

    const meterId =
      sanitizeText(body.meterId ?? body.meter_id, 40) || "METER-01";
    const source = sanitizeText(body.source, 40) || "WhatsApp Photo";
    const dataSource = parseDataSource(
      body.data_source ?? body.dataSource,
      "real"
    );
    const recordedAt = new Date().toISOString();

    const reading: MeterReadingRecord = {
      id: `ocr-${crypto.randomUUID()}`,
      farm_id: farmId,
      meter_id: meterId,
      register_m3: Number(registerRaw.toFixed(1)),
      pumped_litres: Math.round(pumpedRaw),
      saved_litres: savedLitres,
      source,
      data_source: dataSource,
      recorded_at: recordedAt,
    };

    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);
    const hasBearer = isValidBearerSecret(context.request, context.env);
    const canWriteFarm = await verifyFarmOwnership(farmId, auth, hasBearer, sql);
    if (!canWriteFarm) {
      return Response.json(
        { ok: false, error: "Forbidden: you can only record meter readings for your own farm." },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    if (sql) {
      await withRlsSql(
        sql,
        { userId: auth.id, role: hasBearer ? "admin" : auth.role, farmId: auth.farmId ?? null },
        (txn) => [
          txn`
            INSERT INTO meter_readings (
              id, farm_id, meter_id, register_m3, pumped_litres, saved_litres,
              source, data_source, recorded_at
            )
            VALUES (
              ${reading.id}, ${reading.farm_id}, ${reading.meter_id},
              ${reading.register_m3}, ${reading.pumped_litres}, ${reading.saved_litres},
              ${reading.source}, ${reading.data_source}, ${reading.recorded_at}
            )
          `,
        ]
      );
    }

    return Response.json(
      { ok: true, database, reading },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to persist meter reading." },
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
    { status: 405, headers: { ...CORS_HEADERS, Allow: "GET, POST, OPTIONS" } }
  );
}
