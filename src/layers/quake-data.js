import { DEFAULT_WINDOW_DAYS, normalizeWindow } from "../ui/panel-state.js";
import { createCache } from "../utils/cache.js";
import { inCoverage } from "../utils/geo.js";
import { fetchWithTimeout } from "../utils/http.js";

const USGS_ENDPOINT = "https://earthquake.usgs.gov/fdsnws/event/1/query";

const PH_BOX = {
  minlatitude: 4,
  maxlatitude: 22,
  minlongitude: 116,
  maxlongitude: 128,
};

const cache = createCache();

function ymd(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** USGS query for the Philippine box over the selected window (7 days by default). */
export function buildQuakeUrl(now = Date.now(), { windowDays = DEFAULT_WINDOW_DAYS } = {}) {
  const days = normalizeWindow(windowDays);
  const start = new Date(now - days * 24 * 60 * 60 * 1000);
  const url = new URL(USGS_ENDPOINT);
  url.searchParams.set("format", "geojson");
  url.searchParams.set("starttime", ymd(start));
  url.searchParams.set("minlatitude", String(PH_BOX.minlatitude));
  url.searchParams.set("maxlatitude", String(PH_BOX.maxlatitude));
  url.searchParams.set("minlongitude", String(PH_BOX.minlongitude));
  url.searchParams.set("maxlongitude", String(PH_BOX.maxlongitude));
  url.searchParams.set("orderby", "time");
  return url.toString();
}

/** USGS GeoJSON feature -> the fields the map and list show, or null. */
export function toQuake(feature) {
  if (!feature || feature.properties?.type !== "earthquake") return null;

  const [lon, lat, depth] = feature.geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lon !== "number") return null;

  const props = feature.properties;
  return {
    id: feature.id,
    lat,
    lon,
    mag: typeof props.mag === "number" ? props.mag : null,
    place: props.place || "Unknown location",
    time: props.time,
    depthKm: typeof depth === "number" ? depth : null,
    url: props.url || null,
    alert: typeof props.alert === "string" ? props.alert : null,
    tsunami: props.tsunami === 1 || props.tsunami === true,
    felt: props.felt ?? null, // people who reported feeling it
    cdi: props.cdi ?? null, // strongest reported intensity
    mmi: props.mmi ?? null, // strongest estimated intensity (ShakeMap)
  };
}

/**
 * USGS `starttime` is sent as a date, so the response can reach back most of
 * an extra day. Trim it to the window the visitor picked.
 */
export function withinWindow(quakes, windowDays, now = Date.now()) {
  const start = now - windowDays * 24 * 60 * 60 * 1000;
  return quakes.filter((quake) => quake.time == null || quake.time >= start);
}

/**
 * Fetch earthquakes for the selected window. Results are cached per URL for
 * five minutes; `force` skips the cache read (an explicit user refresh) but
 * still stores the response. Rejects on network, HTTP, or timeout failure.
 */
export async function loadEarthquakes({ force = false, windowDays = DEFAULT_WINDOW_DAYS } = {}) {
  const url = buildQuakeUrl(Date.now(), { windowDays });

  if (!force) {
    const cached = cache.get(url);
    if (cached) return { ...cached, fromCache: true };
  }

  const response = await fetchWithTimeout(url, { options: { headers: { Accept: "application/geo+json" } } });
  if (!response.ok) {
    throw new Error(`USGS responded ${response.status}`);
  }

  const data = await response.json();
  const all = (data.features ?? []).map(toQuake).filter(Boolean);
  const quakes = withinWindow(all, normalizeWindow(windowDays));
  const result = { quakes, fetchedAt: Date.now() };
  cache.set(url, result);

  return { ...result, fromCache: false };
}

/** USGS query for one event with its products (ShakeMap, PAGER, and so on). */
export function buildDetailUrl(id) {
  const url = new URL(USGS_ENDPOINT);
  url.searchParams.set("format", "geojson");
  url.searchParams.set("eventid", id);
  return url.toString();
}

/**
 * One quake by id, for links to quakes that have left the time window. Null
 * when USGS does not know the id or the quake is off this map; rejects when
 * the answer could not be fetched.
 */
export async function loadQuake(id) {
  const response = await fetchWithTimeout(buildDetailUrl(id));
  if ([204, 400, 404].includes(response.status)) return null;
  if (!response.ok) throw new Error(`USGS responded ${response.status}`);
  const quake = toQuake(await response.json());
  return quake && inCoverage(quake) ? quake : null;
}
