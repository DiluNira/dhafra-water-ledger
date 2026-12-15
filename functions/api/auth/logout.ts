import { buildClearSessionCookie } from "../../_lib/auth";
import { PagesContext, buildCorsHeaders } from "../../_lib/db";

const CORS_HEADERS = buildCorsHeaders("POST, OPTIONS");

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: PagesContext) {
  const cookie = buildClearSessionCookie(context.request.url);
  return Response.json(
    { ok: true, authenticated: false },
    {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Set-Cookie": cookie,
      },
    }
  );
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "POST") return onRequestPost(context);
  if (method === "OPTIONS") return onRequestOptions();
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    { status: 405, headers: { ...CORS_HEADERS, Allow: "POST, OPTIONS" } }
  );
}
