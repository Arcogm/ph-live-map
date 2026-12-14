import { inCoverage } from "../utils/geo.js";
import { fetchWithTimeout } from "../utils/http.js";

const URL_OPEN_EVENTS =
  "https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&status=open&bbox=116,22,128,4";
const TIMEOUT_MS = 20_000; // EONET is often slow

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", // EONET dates are calendar days at midnight UTC
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "7 January 2026", or null. */
export const startLabel = (since) => (since == null ? null : dateFormat.format(since));

function reportUrl(sources) {
  const url = sources?.find((source) => source.id === "SIVolcano")?.url ?? "";
  return url.startsWith("https://volcano.si.edu/") ? url : null;
}

/**
 * NASA EONET events -> Philippine volcanoes it lists as active. EONET has no
 * alert levels and no "last checked" date, so neither is made up here.
 */
export function toVolcanoes(data) {
  if (!Array.isArray(data?.events)) throw new Error("EONET returned no event list");
  return data.events.flatMap((event) => {
    const [lon, lat] = event.geometry?.[0]?.coordinates ?? [];
    // "Phil": the feed has been known to spell the country "Philipines".
    const [, name] = /^(.+?),\s*Phil/i.exec(event.title ?? "") ?? [];
    if (event.closed || !name || !inCoverage({ lat, lon })) return [];
    const since = Date.parse(event.geometry[0].date);
    return [{ id: event.id, name, lat, lon, since: Number.isNaN(since) ? null : since, reportUrl: reportUrl(event.sources) }];
  });
}

export async function loadVolcanoes() {
  const response = await fetchWithTimeout(URL_OPEN_EVENTS, { timeoutMs: TIMEOUT_MS });
  if (!response.ok) throw new Error(`EONET responded ${response.status}`);
  return toVolcanoes(await response.json());
}
