import { isValidBearerSecret, requireAuthOrBearer, verifyFarmOwnership } from "../_lib/auth";
import { LIWA_SPARE_MATCH } from "../../src/lib/farms";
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

const CORS_HEADERS = buildCorsHeaders("GET, POST, PATCH, OPTIONS");
type SosStatus = "open" | "dispatched" | "resolved";
const VALID_STATUSES = new Set<SosStatus>(["open", "dispatched", "resolved"]);

interface SosAlertRecord {
  id: string;
  farm_id: string;
  zone: string;
  issue: string;
  matched_supplier: string;
  status: SosStatus;
  data_source: DataSource;
  created_at: string;
}

interface CreateSosBody {
  farmId?: string;
  farm_id?: string;
  zone?: string;
  issue?: string;
  matchedSupplier?: string;
  matched_supplier?: string;
  status?: string;
  dataSource?: string;
  data_source?: string;
}

interface PatchSosBody {
  id?: string;
  farmId?: string;
  farm_id?: string;
  status?: string;
}

const demoSosAlerts: SosAlertRecord[] = [];

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext) {
  try {
    const url = new URL(context.request.url);
    const farmId = sanitizeText(url.searchParams.get("farmId") ?? "", 80) || null;
    const statusParam = url.searchParams.get("status");
    const dataSourceParam = url.searchParams.get("data_source");

    if (
      statusParam !== null &&
      statusParam !== "" &&
      !VALID_STATUSES.has(statusParam as SosStatus)
    ) {
      return Response.json(
        { ok: false, error: "Invalid status filter (open, dispatched, or resolved)." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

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
        farmId
          ? txn`
              SELECT id, farm_id, zone, issue, matched_supplier, status, data_source, created_at
              FROM valve_sos_alerts
              WHERE farm_id = ${farmId}
              ORDER BY created_at DESC
              LIMIT 50
            `
          : txn`
              SELECT id, farm_id, zone, issue, matched_supplier, status, data_source, created_at
              FROM valve_sos_alerts
              ORDER BY created_at DESC
              LIMIT 50
            `,
      ]);
      const rows = rawRows as unknown as SosAlertRecord[];

      const filtered = rows.filter((row) => {
        if (statusParam && row.status !== statusParam) return false;
        if (dataSourceParam && row.data_source !== dataSourceParam) return false;
        return true;
      });

      return Response.json(
        { ok: true, database, count: filtered.length, alerts: filtered },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    const filtered = demoSosAlerts.filter((row) => {
      if (farmId && row.farm_id !== farmId) return false;
      if (statusParam && row.status !== statusParam) return false;
      if (dataSourceParam && row.data_source !== dataSourceParam) return false;
      return true;
    });

    return Response.json(
      { ok: true, database, count: filtered.length, alerts: filtered },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to load SOS alerts." },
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
    const parsed = await parseJsonBody<CreateSosBody>(context.request);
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

    const zone = sanitizeText(body.zone, 80) || "Zone B Mainline";
    const issue =
      sanitizeText(body.issue, 240) ||
      'Cracked 2" Schedule-80 PVC Ball Valve — high leak';
    const matchedSupplier =
      sanitizeText(body.matchedSupplier ?? body.matched_supplier, 160) ||
      LIWA_SPARE_MATCH.supplierName;
    const status: SosStatus =
      typeof body.status === "string" && VALID_STATUSES.has(body.status as SosStatus)
        ? (body.status as SosStatus)
        : "open";
    const dataSource = parseDataSource(
      body.data_source ?? body.dataSource,
      "real"
    );

    const alert: SosAlertRecord = {
      id: `sos-${crypto.randomUUID()}`,
      farm_id: farmId,
      zone,
      issue,
      matched_supplier: matchedSupplier,
      status,
      data_source: dataSource,
      created_at: new Date().toISOString(),
    };

    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);
    const hasBearer = isValidBearerSecret(context.request, context.env);
    const canWriteFarm = await verifyFarmOwnership(farmId, auth, hasBearer, sql);
    if (!canWriteFarm) {
      return Response.json(
        { ok: false, error: "Forbidden: you can only create SOS alerts for your own farm." },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    if (sql) {
      await withRlsSql(
        sql,
        { userId: auth.id, role: hasBearer ? "admin" : auth.role, farmId: auth.farmId ?? null },
        (txn) => [
          txn`
            INSERT INTO valve_sos_alerts (
              id, farm_id, zone, issue, matched_supplier, status, data_source, created_at
            )
            VALUES (
              ${alert.id}, ${alert.farm_id}, ${alert.zone}, ${alert.issue},
              ${alert.matched_supplier}, ${alert.status}, ${alert.data_source},
              ${alert.created_at}
            )
          `,
        ]
      );
    } else {
      demoSosAlerts.unshift(alert);
      if (demoSosAlerts.length > 50) demoSosAlerts.length = 50;
    }

    return Response.json(
      { ok: true, database, alert },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to create SOS alert." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestPatch(context: PagesContext) {
  try {
    const auth = await requireAuthOrBearer(context.request, context.env);
    if (!auth) {
      return Response.json(
        { ok: false, error: "Authentication required." },
        { status: 401, headers: CORS_HEADERS }
      );
    }
    const parsed = await parseJsonBody<PatchSosBody>(context.request);
    if (!parsed.ok) {
      return Response.json(
        { ok: false, error: parsed.error },
        { status: parsed.status, headers: CORS_HEADERS }
      );
    }

    const body = parsed.data;
    const id = sanitizeText(body.id, 80);
    const farmId = sanitizeText(body.farmId ?? body.farm_id, 80);
    const status = body.status as SosStatus;

    if (!status || !VALID_STATUSES.has(status)) {
      return Response.json(
        { ok: false, error: "status must be open, dispatched, or resolved." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (!id && !farmId) {
      return Response.json(
        { ok: false, error: "Either id or farmId is required to update SOS status." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const database = getDatabaseMode(context.env);
    const sql = getSql(context.env);
    const hasBearer = isValidBearerSecret(context.request, context.env);

    if (!hasBearer && auth.role !== "admin") {
      let targetFarmId = farmId;
      if (id) {
        if (sql) {
          const [existing] = (await withRlsSql(
            sql,
            { userId: auth.id, role: auth.role, farmId: auth.farmId ?? null },
            (txn) => [
              txn`
                SELECT farm_id
                FROM valve_sos_alerts
                WHERE id = ${id}
                LIMIT 1
              `,
            ]
          )) as unknown as [Array<{ farm_id: string }>];
          targetFarmId = existing[0]?.farm_id ?? "";
        } else {
          const existing = demoSosAlerts.find((item) => item.id === id);
          targetFarmId = existing?.farm_id ?? "";
        }
      }
      const canPatchFarm = await verifyFarmOwnership(targetFarmId, auth, hasBearer, sql);
      if (!canPatchFarm) {
        return Response.json(
          { ok: false, error: "Forbidden: you can only update SOS alerts for your own farm." },
          { status: 403, headers: CORS_HEADERS }
        );
      }
      if (farmId && targetFarmId && farmId !== targetFarmId) {
        return Response.json(
          { ok: false, error: "Forbidden: target alert does not belong to your farm." },
          { status: 403, headers: CORS_HEADERS }
        );
      }
    }

    if (sql) {
      const [rawUpdated] = await withRlsSql(
        sql,
        { userId: auth.id, role: hasBearer ? "admin" : auth.role, farmId: auth.farmId ?? null },
        (txn) => [
          id
            ? txn`
                UPDATE valve_sos_alerts
                SET status = ${status}
                WHERE id = ${id}
                RETURNING id, farm_id, zone, issue, matched_supplier, status, data_source, created_at
              `
            : txn`
                UPDATE valve_sos_alerts
                SET status = ${status}
                WHERE farm_id = ${farmId} AND status <> 'resolved'
                RETURNING id, farm_id, zone, issue, matched_supplier, status, data_source, created_at
              `,
        ]
      );
      const updated = rawUpdated as unknown as SosAlertRecord[];

      return Response.json(
        { ok: true, database, updatedCount: updated.length, alerts: updated },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    let updatedCount = 0;
    const updatedAlerts: SosAlertRecord[] = [];
    for (const item of demoSosAlerts) {
      if ((id && item.id === id) || (!id && farmId && item.farm_id === farmId && item.status !== "resolved")) {
        item.status = status;
        updatedCount += 1;
        updatedAlerts.push(item);
      }
    }

    return Response.json(
      { ok: true, database, updatedCount, alerts: updatedAlerts },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return Response.json(
      { ok: false, error: "Failed to update SOS alert." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "POST") return onRequestPost(context);
  if (method === "PATCH") return onRequestPatch(context);
  if (method === "OPTIONS") return onRequestOptions();
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: "GET, POST, PATCH, OPTIONS" },
    }
  );
}
