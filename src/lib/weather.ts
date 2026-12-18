export interface DailyForecastPoint {
  date: string;
  et0: number;
  tempMax: number;
}

export interface WeatherData {
  et0: number;
  tempMax: number;
  date: string;
  source: "live" | "fallback";
  locationLabel: string;
  latitude: number;
  longitude: number;
  forecast: DailyForecastPoint[];
}

export const DEFAULT_LIWA_LAT = 23.1333;
export const DEFAULT_LIWA_LON = 53.7833;

function formatLocationLabel(lat: number, lon: number): string {
  const isDefaultLiwa =
    Math.abs(lat - DEFAULT_LIWA_LAT) < 0.02 &&
    Math.abs(lon - DEFAULT_LIWA_LON) < 0.02;
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
  if (isDefaultLiwa) {
    return `Liwa, Al Dhafra (${latStr}, ${lonStr})`;
  }
  return `Al Dhafra / UAE (${latStr}, ${lonStr})`;
}

const FALLBACK_WEATHER = (
  lat = DEFAULT_LIWA_LAT,
  lon = DEFAULT_LIWA_LON
): WeatherData => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    et0: 3.5,
    tempMax: 27.5,
    date: today,
    source: "fallback",
    locationLabel: formatLocationLabel(lat, lon),
    latitude: lat,
    longitude: lon,
    forecast: [
      { date: today, et0: 3.5, tempMax: 27.5 },
      { date: "Day +1", et0: 3.6, tempMax: 28.0 },
      { date: "Day +2", et0: 3.4, tempMax: 27.1 },
      { date: "Day +3", et0: 3.5, tempMax: 27.4 },
      { date: "Day +4", et0: 3.7, tempMax: 28.2 },
      { date: "Day +5", et0: 3.5, tempMax: 27.8 },
      { date: "Day +6", et0: 3.6, tempMax: 28.1 },
    ],
  };
};

interface OpenMeteoResponse {
  daily?: {
    time?: string[];
    et0_fao_evapotranspiration?: number[];
    temperature_2m_max?: number[];
  };
}

/**
 * Fetches live daily FAO-56 Reference Evapotranspiration (ET0) and max temperature
 * from Open-Meteo for the requested coordinates (defaulting to Liwa, Al Dhafra:
 * 23.1333°N, 53.7833°E), falling back gracefully to ET0 = 3.5 mm/day.
 */
export async function fetchLiwaWeather(
  lat = DEFAULT_LIWA_LAT,
  lon = DEFAULT_LIWA_LON
): Promise<WeatherData> {
  const resolvedLat =
    typeof lat === "number" && Number.isFinite(lat) ? lat : DEFAULT_LIWA_LAT;
  const resolvedLon =
    typeof lon === "number" && Number.isFinite(lon) ? lon : DEFAULT_LIWA_LON;

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    String(resolvedLat)
  )}&longitude=${encodeURIComponent(
    String(resolvedLon)
  )}&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai`;

  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return FALLBACK_WEATHER(resolvedLat, resolvedLon);
    }

    const data = (await res.json()) as OpenMeteoResponse;
    const times = data.daily?.time ?? [];
    const et0Arr = data.daily?.et0_fao_evapotranspiration ?? [];
    const tempArr = data.daily?.temperature_2m_max ?? [];

    const firstEt0 = et0Arr[0];
    const firstTemp = tempArr[0];
    const firstDate = times[0];

    if (
      typeof firstEt0 !== "number" ||
      Number.isNaN(firstEt0) ||
      typeof firstTemp !== "number" ||
      Number.isNaN(firstTemp)
    ) {
      return FALLBACK_WEATHER(resolvedLat, resolvedLon);
    }

    const forecast: DailyForecastPoint[] = times.map((date, idx) => ({
      date,
      et0: Number((et0Arr[idx] ?? firstEt0).toFixed(2)),
      tempMax: Number((tempArr[idx] ?? firstTemp).toFixed(1)),
    }));

    return {
      et0: Number(firstEt0.toFixed(2)),
      tempMax: Number(firstTemp.toFixed(1)),
      date: firstDate ?? new Date().toISOString().slice(0, 10),
      source: "live",
      locationLabel: formatLocationLabel(resolvedLat, resolvedLon),
      latitude: resolvedLat,
      longitude: resolvedLon,
      forecast,
    };
  } catch {
    return FALLBACK_WEATHER(resolvedLat, resolvedLon);
  }
}
