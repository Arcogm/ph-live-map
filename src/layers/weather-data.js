import { createCache } from "../utils/cache.js";
import { fetchWithTimeout } from "../utils/http.js";

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const CURRENT_FIELDS = [
  "temperature_2m",
  "apparent_temperature",
  "precipitation",
  "weather_code",
  "wind_speed_10m",
  "wind_direction_10m",
];
const DAILY_FIELDS = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
  "precipitation_sum",
];
const HOURLY_FIELDS = ["precipitation_probability", "precipitation"];
const FORECAST_DAYS = 7;
const FORECAST_HOURS = 12;

const cache = createCache();

/** 4 decimal places ~11 m of precision: nearby clicks share a cache entry. */
export function roundCoord(value) {
  return Math.round(Number(value) * 10_000) / 10_000;
}

export function buildWeatherUrl(lat, lon) {
  const url = new URL(ENDPOINT);
  url.searchParams.set("latitude", String(roundCoord(lat)));
  url.searchParams.set("longitude", String(roundCoord(lon)));
  url.searchParams.set("current", CURRENT_FIELDS.join(","));
  url.searchParams.set("daily", DAILY_FIELDS.join(","));
  url.searchParams.set("hourly", HOURLY_FIELDS.join(","));
  url.searchParams.set("forecast_days", String(FORECAST_DAYS));
  url.searchParams.set("forecast_hours", String(FORECAST_HOURS));
  url.searchParams.set("timezone", "Asia/Manila");
  return url.toString();
}

/** Current conditions + 7-day daily forecast + 12 h hourly rain, from one payload. */
export function toWeather(data, now = Date.now()) {
  const current = data.current;
  if (!current || typeof current.temperature_2m !== "number") {
    throw new Error("Open-Meteo returned no current conditions");
  }

  const daily = data.daily?.time
    ? data.daily.time.map((date, i) => ({
        date,
        code: data.daily.weather_code?.[i] ?? null,
        minC: data.daily.temperature_2m_min?.[i] ?? null,
        maxC: data.daily.temperature_2m_max?.[i] ?? null,
        rainChance: data.daily.precipitation_probability_max?.[i] ?? null,
        rainMm: data.daily.precipitation_sum?.[i] ?? null,
      }))
    : [];

  const hourly = data.hourly?.time
    ? data.hourly.time.map((time, i) => ({
        time,
        chance: data.hourly.precipitation_probability?.[i] ?? null,
        mm: data.hourly.precipitation?.[i] ?? null,
      }))
    : [];

  return {
    tempC: current.temperature_2m,
    feelsC: current.apparent_temperature,
    rainMm: current.precipitation,
    windKmh: current.wind_speed_10m,
    windDirDeg: current.wind_direction_10m,
    code: current.weather_code,
    fetchedAt: now,
    time: current.time,
    daily,
    hourly,
  };
}

/** Current conditions at a point, cached for five minutes. Rejects on failure. */
export async function loadWeather(lat, lon) {
  const url = buildWeatherUrl(lat, lon);

  const cached = cache.get(url);
  if (cached) return { ...cached, fromCache: true };

  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo responded ${response.status}`);
  }

  const result = toWeather(await response.json());

  cache.set(url, result);
  return { ...result, fromCache: false };
}
