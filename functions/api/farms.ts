import { requireAuthOrBearer } from "../_lib/auth";
import { PRELOADED_FARMS } from "../../src/lib/farms";
import type {
  IrrigationMode,
  SalinityTier,
  WorkerLanguage,
} from "../../src/lib/irrigation";
import {
  DataSource,
  PagesContext,
  VALID_DATA_SOURCES,
  buildCorsHeaders,
  getAdminWhatsAppConfig,
  getDatabaseMode,
  getSql,
  maskPhoneNumber,
  parseDataSource,
  parseJsonBody,
  sanitizePhone,
  sanitizeText,
  withRlsSql,
} from "../_lib/db";

const VALID_MODES = new Set<IrrigationMode>(["drip", "bubbler", "flood", "hose"]);
const VALID_SALINITIES = new Set<SalinityTier>(["tap", "low", "medium", "high"]);
const VALID_LANGUAGES = new Set<WorkerLanguage>(["ur", "hi", "ar", "en"]);

interface FarmApiRecord {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  region: string;
  palm_count: number;
  mode: IrrigationMode;
  salinity: SalinityTier;
  language: WorkerLanguage;
  worker_name: string;
  worker_phone: string;
  meter_id: string;
  admin_whatsapp: string;
  data_source: DataSource;
  owner_user_id?: string | null;
  created_at: string;
}

interface CreateFarmBody {
  name?: string;
  shortName?: string;
  short_name?: string;
  region?: string;
  location?: string;
  palmCount?: number;
  palm_count?: number;
  mode?: string;
  salinity?: string;
  language?: string;
  workerName?: string;
  worker_name?: string;
  workerPhone?: string;
  worker_phone?: string;
  meterId?: string;
  meter_id?: string;
  adminWhatsApp?: string;
  admin_whatsapp?: string;
  dataSource?: string;
  data_source?: string;
}

const fallbackFarms: FarmApiRecord[] = PRELOADED_FARMS.map((f) => ({
  id: f.id,
  slug: f.id,
  name: f.name,
  short_name: f.shortName,
  region: f.location,
  palm_count: f.palmCount,
  mode: f.mode,
  salinity: f.salinity,
  language: f.language,
  worker_name: f.workerName,
  worker_phone: f.workerPhone,
  meter_id: f.meterId,
  admin_whatsapp: f.adminWhatsApp,
  data_source: f.dataSource,
  created_at: "2026-12-01T06:00:00.000Z",
}));

function redactFarmPii(farm: FarmApiRecord): FarmApiRecord {
  return {
    ...farm,
    worker_phone: maskPhoneNumber(farm.worker_phone),
    admin_whatsapp: maskPhoneNumber(farm.admin_whatsapp),
  };
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || `farm-${Date.now()}`;
}

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("GET, POST, OPTIONS", context?.request),
  });
}

export async function onRequestGet(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("GET, POST, OPTIONS", context.request);
  try {
    const url = new URL(context.request.url);
    const dataSourceParam = url.searchParams.get("data_source");

    if (
      dataSourceParam !== null &&
      dataSourceParam !== "" &&
      !VALID_DATA_SOURCES.has(dataSourceParam as DataSource)
    ) {
      return Response.json(
        {
          ok: false,
          error:
            "Invalid data_source filter. Must be real, test, or simulated.",
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const session = await requireAuthOrBearer(context.request, context.env);
    const isAuthed = session !== null;
    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    if (sql) {
      const rlsCtx = session
        ? { userId: session.id, role: session.role, farmId: session.farmId ?? null }
        : { userId: null, role: "public", farmId: null };
      let rows: FarmApiRecord[];
      try {
        const [r] = await withRlsSql(sql, rlsCtx, (txn) => [
          dataSourceParam
            ? txn`
                SELECT id, slug, name, short_name, region, palm_count, mode, salinity,
                       language, worker_name, worker_phone, meter_id, admin_whatsapp,
                       data_source, owner_user_id, created_at
                FROM farms
                WHERE data_source = ${dataSourceParam}
                ORDER BY created_at ASC
              `
            : txn`
                SELECT id, slug, name, short_name, region, palm_count, mode, salinity,
                       language, worker_name, worker_phone, meter_id, admin_whatsapp,
                       data_source, owner_user_id, created_at
                FROM farms
                ORDER BY created_at ASC
              `,
        ]);
        rows = r as unknown as FarmApiRecord[];
      } catch {
        const [r] = await withRlsSql(sql, rlsCtx, (txn) => [
          dataSourceParam
            ? txn`
                SELECT id, slug, name, short_name, region, palm_count, mode, salinity,
                       language, worker_name, worker_phone, meter_id, admin_whatsapp,
                       data_source, created_at
                FROM farms
                WHERE data_source = ${dataSourceParam}
                ORDER BY created_at ASC
              `
            : txn`
                SELECT id, slug, name, short_name, region, palm_count, mode, salinity,
                       language, worker_name, worker_phone, meter_id, admin_whatsapp,
                       data_source, created_at
                FROM farms
                ORDER BY created_at ASC
              `,
        ]);
        rows = r as unknown as FarmApiRecord[];
      }

      const scopedRows =
        session && session.role !== "admin"
          ? rows.filter(
              (f) =>
                f.id === session.farmId ||
                f.slug === session.farmId ||
                (f.owner_user_id && f.owner_user_id === session.id)
            )
          : rows;
      const farms = isAuthed ? scopedRows : scopedRows.map(redactFarmPii);
      return Response.json(
        {
          ok: true,
          database,
          authenticated: isAuthed,
          count: farms.length,
          farms,
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const filtered = dataSourceParam
      ? fallbackFarms.filter((f) => f.data_source === dataSourceParam)
      : fallbackFarms;
    const scopedFallback =
      session && session.role !== "admin"
        ? filtered.filter(
            (f) =>
              f.id === session.farmId ||
              f.slug === session.farmId ||
              (f.owner_user_id && f.owner_user_id === session.id)
          )
        : filtered;
    const farms = isAuthed ? scopedFallback : scopedFallback.map(redactFarmPii);

    return Response.json(
      {
        ok: true,
        database,
        authenticated: isAuthed,
        count: farms.length,
        farms,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to load farms." },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function onRequestPost(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("GET, POST, OPTIONS", context.request);
  try {
    const auth = await requireAuthOrBearer(context.request, context.env);
    if (!auth) {
      return Response.json(
        { ok: false, error: "Authentication required." },
        { status: 401, headers: corsHeaders }
      );
    }
    const parsed = await parseJsonBody<CreateFarmBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: corsHeaders }
      );
    }

    const body = parsed.data;
    const shortName = sanitizeText(
      body.shortName ?? body.short_name ?? body.name,
      80
    );
    const name = sanitizeText(
      body.name ?? body.shortName ?? body.short_name,
      140
    );
    const region =
      sanitizeText(body.region ?? body.location, 100) || "Liwa, Al Dhafra";

    if (!shortName || shortName.length < 2) {
      return Response.json(
        { ok: false, error: "Farm name is required (at least 2 characters)." },
        { status: 400, headers: corsHeaders }
      );
    }

    const palmRaw = body.palmCount ?? body.palm_count;
    if (
      typeof palmRaw !== "number" ||
      !Number.isFinite(palmRaw) ||
      palmRaw < 1 ||
      palmRaw > 50000
    ) {
      return Response.json(
        { ok: false, error: "palmCount must be a number between 1 and 50000." },
        { status: 400, headers: corsHeaders }
      );
    }
    const palmCount = Math.round(palmRaw);

    const modeRaw = (body.mode ?? "drip") as IrrigationMode;
    if (!VALID_MODES.has(modeRaw)) {
      return Response.json(
        {
          ok: false,
          error: "Invalid irrigation mode (drip, bubbler, or flood).",
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const salinityRaw = (body.salinity ?? "medium") as SalinityTier;
    if (!VALID_SALINITIES.has(salinityRaw)) {
      return Response.json(
        { ok: false, error: "Invalid salinity tier (low, medium, or high)." },
        { status: 400, headers: corsHeaders }
      );
    }

    const languageRaw = (body.language ?? "ar") as WorkerLanguage;
    if (!VALID_LANGUAGES.has(languageRaw)) {
      return Response.json(
        { ok: false, error: "Invalid worker language (ur, hi, ar, or en)." },
        { status: 400, headers: corsHeaders }
      );
    }

    const dataSource = parseDataSource(
      body.data_source ?? body.dataSource,
      "real"
    );
    const workerName =
      sanitizeText(body.workerName ?? body.worker_name, 80) || "Farm Worker";
    const workerPhone = sanitizePhone(
      body.workerPhone ?? body.worker_phone,
      "+971 50 000 0000"
    );
    const slugBase = slugify(shortName);
    const suffix = Math.random().toString(36).slice(2, 6);
    const slug = `${slugBase}-${suffix}`;
    const id = slug;
    const meterId =
      sanitizeText(body.meterId ?? body.meter_id, 40) ||
      `MTR-${slugBase.slice(0, 6).toUpperCase()}-${suffix.toUpperCase()}`;
    const adminWa = getAdminWhatsAppConfig(context.env);
    const adminWhatsApp = sanitizePhone(
      body.adminWhatsApp ?? body.admin_whatsapp,
      adminWa.display
    );
    const createdAt = new Date().toISOString();

    const record: FarmApiRecord = {
      id,
      slug,
      name: name || shortName,
      short_name: shortName,
      region,
      palm_count: palmCount,
      mode: modeRaw,
      salinity: salinityRaw,
      language: languageRaw,
      worker_name: workerName,
      worker_phone: workerPhone,
      meter_id: meterId,
      admin_whatsapp: adminWhatsApp,
      data_source: dataSource,
      owner_user_id: auth.id,
      created_at: createdAt,
    };

    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);

    if (sql) {
      const rlsCtx = { userId: auth.id, role: auth.role, farmId: auth.farmId ?? null };
      try {
        await withRlsSql(sql, rlsCtx, (txn) => [
          txn`
            INSERT INTO farms (
              id, slug, name, short_name, region, palm_count, mode, salinity,
              language, worker_name, worker_phone, meter_id, admin_whatsapp,
              data_source, owner_user_id, created_at
            )
            VALUES (
              ${record.id}, ${record.slug}, ${record.name}, ${record.short_name},
              ${record.region}, ${record.palm_count}, ${record.mode}, ${record.salinity},
              ${record.language}, ${record.worker_name}, ${record.worker_phone},
              ${record.meter_id}, ${record.admin_whatsapp}, ${record.data_source},
              ${auth.id}, ${record.created_at}
            )
          `,
        ]);
      } catch {
        await withRlsSql(sql, rlsCtx, (txn) => [
          txn`
            INSERT INTO farms (
              id, slug, name, short_name, region, palm_count, mode, salinity,
              language, worker_name, worker_phone, meter_id, admin_whatsapp,
              data_source, created_at
            )
            VALUES (
              ${record.id}, ${record.slug}, ${record.name}, ${record.short_name},
              ${record.region}, ${record.palm_count}, ${record.mode}, ${record.salinity},
              ${record.language}, ${record.worker_name}, ${record.worker_phone},
              ${record.meter_id}, ${record.admin_whatsapp}, ${record.data_source},
              ${record.created_at}
            )
          `,
        ]);
      }
    } else {
      fallbackFarms.push(record);
    }

    return Response.json(
      { ok: true, database, farm: record },
      { status: 201, headers: corsHeaders }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to create farm." },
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
