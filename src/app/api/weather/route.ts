import { NextResponse } from "next/server";
import { fetchLiwaWeather } from "@/lib/weather";

export async function GET() {
  const weather = await fetchLiwaWeather();
  return NextResponse.json(weather, { status: 200 });
}
