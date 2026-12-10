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
  forecast: DailyForecastPoint[];
}

const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=23.13&longitude=53.78&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai";

const FALLBACK_WEATHER = (): WeatherData => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    et0: 3.5,
    tempMax: 27.5,
    date: today,
    source: "fallback",
    locationLabel: "Liwa, Al Dhafra (23.13°N, 53.78°E)",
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
 * for Liwa, Al Dhafra from Open-Meteo, falling back gracefully to ET0 = 3.5 mm/day.
 */
export async function fetchLiwaWeather(): Promise<WeatherData> {
  try {
    const res = await fetch(OPEN_METEO_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return FALLBACK_WEATHER();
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
      return FALLBACK_WEATHER();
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
      locationLabel: "Liwa, Al Dhafra (23.13°N, 53.78°E)",
      forecast,
    };
  } catch {
    return FALLBACK_WEATHER();
  }
}
