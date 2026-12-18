import {
  DEFAULT_LIWA_LAT,
  DEFAULT_LIWA_LON,
  fetchLiwaWeather,
} from "../../src/lib/weather";
import { buildCorsHeaders, type PagesContext } from "../_lib/db";

export async function onRequestOptions(context?: PagesContext) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders("GET, OPTIONS", context?.request),
  });
}

export async function onRequestGet(context: PagesContext) {
  const corsHeaders = buildCorsHeaders("GET, OPTIONS", context.request);
  try {
    const url = new URL(context.request.url);
    const latParam = url.searchParams.get("lat");
    const lonParam = url.searchParams.get("lon");

    let resolvedLat = DEFAULT_LIWA_LAT;
    let resolvedLon = DEFAULT_LIWA_LON;

    if (latParam !== null || lonParam !== null) {
      if (
        latParam === null ||
        lonParam === null ||
        latParam.trim() === "" ||
        lonParam.trim() === ""
      ) {
        return Response.json(
          {
            ok: false,
            error:
              "Both lat and lon query parameters are required when specifying coordinates",
          },
          { status: 400, headers: corsHeaders }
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
          { status: 400, headers: corsHeaders }
        );
      }

      resolvedLat = lat;
      resolvedLon = lon;
    }

    const weather = await fetchLiwaWeather(resolvedLat, resolvedLon);
    return Response.json(weather, {
      status: 200,
      headers: corsHeaders,
    });
  } catch {
    return Response.json(
      { ok: false, error: "Failed to retrieve Liwa weather telemetry" },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function onRequest(context: PagesContext) {
  const method = context.request.method.toUpperCase();
  if (method === "GET") return onRequestGet(context);
  if (method === "OPTIONS") return onRequestOptions(context);
  return Response.json(
    { ok: false, error: `Method ${method} not allowed` },
    {
      status: 405,
      headers: buildCorsHeaders("GET, OPTIONS", context.request, {
        Allow: "GET, OPTIONS",
      }),
    }
  );
}
