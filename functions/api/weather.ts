import { fetchLiwaWeather } from "../../src/lib/weather";

interface PagesContext {
  request: Request;
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
};

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function onRequestGet(context: PagesContext) {
  try {
    const url = new URL(context.request.url);
    const latParam = url.searchParams.get("lat");
    const lonParam = url.searchParams.get("lon");

    if (latParam !== null || lonParam !== null) {
      if (
        latParam === null ||
        lonParam === null ||
        latParam.trim() === "" ||
        lonParam.trim() === ""
      ) {
        return Response.json(
          { ok: false, error: "Both lat and lon query parameters are required when specifying coordinates" },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const lat = Number(latParam);
      const lon = Number(lonParam);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        return Response.json(
          { ok: false, error: "Invalid lat/lon query parameters" },
          { status: 400, headers: CORS_HEADERS }
        );
      }
    }

    const weather = await fetchLiwaWeather();
    return Response.json(weather, {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch {
    return Response.json(
      { ok: false, error: "Failed to retrieve Liwa weather telemetry" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "OPTIONS") return onRequestOptions();
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: {
        ...CORS_HEADERS,
        Allow: "GET, OPTIONS",
      },
    }
  );
}
