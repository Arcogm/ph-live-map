import { createCache } from "../utils/cache.js";
import { fetchWithTimeout } from "../utils/http.js";

const ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
export const MIN_QUERY_LENGTH = 2;
export const MAX_RESULTS = 6;

const cache = createCache();

/** Trim and collapse whitespace; null below the two-character minimum. */
export function normalizeQuery(raw) {
  const query = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return query.length >= MIN_QUERY_LENGTH ? query : null;
}

/** Open-Meteo geocoding query restricted to the Philippines. */
export function buildSearchUrl(query, { count = MAX_RESULTS } = {}) {
  const url = new URL(ENDPOINT);
  url.searchParams.set("name", String(query).trim());
  url.searchParams.set("count", String(count));
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  url.searchParams.set("countryCode", "PH");
  return url.toString();
}

/** "Santa Cruz, Capital District, National Capital Region" with repeats dropped. */
function regionOf(result) {
  const parts = [result.admin2, result.admin1].filter(
    (part) => typeof part === "string" && part.trim() !== "",
  );
  const seen = new Set();
  const unique = parts.filter((part) => {
    const key = part.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.join(", ") || "Philippines";
}

/** Geocoding payload -> the place fields the map and list need. */
export function toPlaces(data) {
  const results = Array.isArray(data?.results) ? data.results : [];
  const seen = new Set();
  const places = [];

  for (const result of results) {
    if (typeof result?.latitude !== "number" || typeof result?.longitude !== "number") continue;
    const key = result.id ?? `${result.name}:${result.latitude},${result.longitude}`;
    if (seen.has(key)) continue;
    seen.add(key);

    places.push({
      id: result.id ?? key,
      name: result.name || "Unknown place",
      region: regionOf(result),
      lat: result.latitude,
      lon: result.longitude,
      timezone: result.timezone || "Asia/Manila",
    });
  }

  return places;
}

/** "Manila · National Capital Region" for the input and result rows. */
export function placeLabel(place) {
  return place.region ? `${place.name} · ${place.region}` : place.name;
}

/**
 * Places in the Philippines matching the query. Results are cached per URL
 * for five minutes, so retyping a name does not spend another request.
 * Rejects on network, HTTP, or timeout failure.
 */
export async function searchPlaces(query, { count = MAX_RESULTS } = {}) {
  const name = normalizeQuery(query);
  if (!name) return { places: [], query: name };

  const url = buildSearchUrl(name, { count });

  const cached = cache.get(url);
  if (cached) return { ...cached, fromCache: true };

  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo geocoding responded ${response.status}`);
  }

  const result = { places: toPlaces(await response.json()), query: name };
  cache.set(url, result);
  return { ...result, fromCache: false };
}
