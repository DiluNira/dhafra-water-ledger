import { getSessionFromRequest } from "../../_lib/auth";
import { PagesContext, buildCorsHeaders, getDatabaseMode } from "../../_lib/db";

const CORS_HEADERS = buildCorsHeaders("GET, OPTIONS");

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext) {
  const user = await getSessionFromRequest(context.request, context.env);
  const database = getDatabaseMode(context.env);
  return Response.json(
    {
      ok: true,
      authenticated: Boolean(user),
      user,
      database,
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
    { status: 405, headers: { ...CORS_HEADERS, Allow: "GET, OPTIONS" } }
  );
}
