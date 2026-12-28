const ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const CACHE_MS = 30 * 60 * 1000;
export const FORECAST_DAYS = 16;

export interface Day {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitation: number;
  windMax: number;
  gustMax: number;
  sunrise: string;
  sunset: string;
  /** Lowest and highest freezing level over the day, metres. */
  freezingMin: number | null;
  freezingMax: number | null;
}

export interface Forecast {
  fetchedAt: number;
  current: {
    time: string;
    temperature: number;
    wind: number;
    gust: number;
    precipitation: number;
    freezingLevel: number | null;
  };
  days: Day[];
}

export function forecastUrl(lat: number, lon: number, elevation: number | null): string {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: 'temperature_2m,precipitation,wind_speed_10m,wind_gusts_10m',
    hourly: 'freezing_level_height',
    daily:
      'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset',
    timezone: 'Pacific/Auckland',
    forecast_days: String(FORECAST_DAYS),
  });
  if (elevation !== null) params.set('elevation', String(elevation));
  return `${ENDPOINT}?${params}`;
}

function need<T>(value: T | null | undefined, field: string): T {
  if (value === null || value === undefined) throw new Error(`Forecast is missing ${field}`);
  return value;
}

/** Turns an Open-Meteo response into a Forecast, rejecting missing values rather than showing zeros. */
export function parseForecast(data: any, fetchedAt: number): Forecast {
  const current = need(data?.current, 'current');
  const daily = need(data?.daily, 'daily');
  const hourly = need(data?.hourly, 'hourly');
  const hours: string[] = need(hourly.time, 'hourly.time');
  const freezing: (number | null)[] = need(hourly.freezing_level_height, 'freezing level');

  const days: Day[] = [];
  need<string[]>(daily.time, 'daily.time').forEach((date, i) => {
    const values = [
      daily.temperature_2m_max?.[i],
      daily.temperature_2m_min?.[i],
      daily.precipitation_sum?.[i],
      daily.wind_speed_10m_max?.[i],
      daily.wind_gusts_10m_max?.[i],
    ];
    // The far end of the range can be incomplete; drop those days.
    if (values.some((v) => v === null || v === undefined)) return;
    const levels = freezing.filter((v, h): v is number => v !== null && hours[h].startsWith(date));
    days.push({
      date,
      tempMax: values[0],
      tempMin: values[1],
      precipitation: values[2],
      windMax: values[3],
      gustMax: values[4],
      sunrise: need(daily.sunrise?.[i], 'sunrise'),
      sunset: need(daily.sunset?.[i], 'sunset'),
      freezingMin: levels.length ? Math.min(...levels) : null,
      freezingMax: levels.length ? Math.max(...levels) : null,
    });
  });

  const currentHour = String(need(current.time, 'current.time')).slice(0, 13);
  const hourIndex = hours.findIndex((t) => t.startsWith(currentHour));

  return {
    fetchedAt,
    current: {
      time: current.time,
      temperature: need(current.temperature_2m, 'temperature'),
      wind: need(current.wind_speed_10m, 'wind'),
      gust: need(current.wind_gusts_10m, 'gusts'),
      precipitation: need(current.precipitation, 'precipitation'),
      freezingLevel: freezing[hourIndex] ?? null,
    },
    days,
  };
}

const cache = new Map<string, Forecast>();

export async function getForecast(
  lat: number,
  lon: number,
  elevation: number | null,
): Promise<Forecast> {
  const url = forecastUrl(lat, lon, elevation);
  const hit = cache.get(url);
  if (hit && Date.now() - hit.fetchedAt < CACHE_MS) return hit;

  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Weather service returned HTTP ${res.status}`);
  const forecast = parseForecast(await res.json(), Date.now());
  cache.set(url, forecast);
  return forecast;
}
