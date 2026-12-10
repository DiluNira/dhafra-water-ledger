import { fetchLiwaWeather } from "../../src/lib/weather";

export async function onRequestGet() {
  const weather = await fetchLiwaWeather();
  return Response.json(weather, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
