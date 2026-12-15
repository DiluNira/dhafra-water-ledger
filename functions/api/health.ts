import {
  PagesContext,
  buildCorsHeaders,
  getDatabaseMode,
  getSql,
} from "../_lib/db";

const CORS_HEADERS = buildCorsHeaders("GET, OPTIONS");

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext) {
  const mode = getDatabaseMode(context.env);
  let database: "neon_live" | "demo_fallback" = mode;

  if (mode === "neon_live") {
    const sql = getSql(context.env);
    if (sql) {
      try {
        await sql`SELECT 1 AS ok`;
      } catch {
        database = "demo_fallback";
      }
    }
  }

  return Response.json(
    {
      ok: true,
      database,
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "OPTIONS") return onRequestOptions();
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: "GET, OPTIONS" },
    }
  );
}
