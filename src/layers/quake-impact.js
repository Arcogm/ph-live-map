import { intensity } from "../ui/intensity.js";
import { createCache } from "../utils/cache.js";
import { fetchWithTimeout } from "../utils/http.js";
import { buildDetailUrl } from "./quake-data.js";

const cache = createCache();

const KNOWN_TOWN = 50_000;

/**
 * The places PAGER estimates shook hardest. Towns of 50,000 or more are
 * easier to recognize, so they are preferred when there are at least three.
 */
export function strongestCities(cities, count = 5) {
  const rated = (cities ?? []).filter((city) => typeof city.mmi === "number");
  const towns = rated.filter((city) => city.pop >= KNOWN_TOWN);
  return (towns.length >= 3 ? towns : rated).sort((a, b) => b.mmi - a.mmi).slice(0, count);
}

const roundPeople = (count) => {
  const rounded = Number(count.toPrecision(2));
  return rounded >= 1_000_000 ? `${rounded / 1_000_000} million` : rounded.toLocaleString("en-US");
};

/**
 * One sentence from PAGER's people-per-intensity bins (index 0 is level I):
 * the strongest of VI, V, or IV that reached at least 1,000 people.
 */
export function exposureLine(bins) {
  if (!Array.isArray(bins)) return null;
  for (const level of [6, 5, 4]) {
    const people = bins.slice(level - 1).reduce((sum, count) => sum + count, 0);
    if (people >= 1000) {
      return `An estimated ${roundPeople(people)} people had ${intensity(level).label.toLowerCase()} shaking or more.`;
    }
  }
  return null;
}

/** ShakeMap and PAGER files -> what the detail view shows. Any may be null. */
export function toImpact({ imageUrl, info, cities, exposures }) {
  const area = info?.output?.map_information;
  const bounds = [
    [Number(area?.min?.latitude), Number(area?.min?.longitude)],
    [Number(area?.max?.latitude), Number(area?.max?.longitude)],
  ];
  const placed = imageUrl && bounds.flat().every(Number.isFinite);
  return {
    overlay: placed ? { url: imageUrl, bounds } : null,
    cities: strongestCities(cities?.all_cities),
    exposure: exposureLine(exposures?.population_exposure?.aggregated_exposure),
  };
}

async function getJson(url) {
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`USGS responded ${response.status}`);
  return response.json();
}

/**
 * Shaking details for one quake: one event query, then up to three product
 * files. Cached for five minutes. Rejects if any request fails, so the view
 * offers a retry instead of passing off part of the answer as all of it.
 */
export async function loadImpact(id) {
  const cached = cache.get(id);
  if (cached) return cached;

  const event = await getJson(buildDetailUrl(id));
  const products = event.properties?.products ?? {};
  const shakemap = products.shakemap?.[0]?.contents ?? {};
  const pager = products.losspager?.[0]?.contents ?? {};
  const file = (contents, name) => (contents[name]?.url ? getJson(contents[name].url) : null);

  const [info, cities, exposures] = await Promise.all([
    file(shakemap, "download/info.json"),
    file(pager, "json/cities.json"),
    file(pager, "json/exposures.json"),
  ]);
  const imageUrl = shakemap["download/intensity_overlay.png"]?.url ?? null;
  const impact = toImpact({ imageUrl, info, cities, exposures });
  cache.set(id, impact);
  return impact;
}
