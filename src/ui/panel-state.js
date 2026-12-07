import { formatManila, formatManilaFull, relativeTime } from "./format.js";
import { isStale } from "./freshness.js";

/** Selectable windows, in days. Mirrors the USGS query options. */
export const WINDOWS = [1, 7, 30];
export const DEFAULT_WINDOW_DAYS = 7;

/** Clamp a requested window to the supported set, falling back to 7 days. */
export function normalizeWindow(days) {
  const value = Number(days);
  return WINDOWS.includes(value) ? value : DEFAULT_WINDOW_DAYS;
}

/** "the last 24 hours" | "the last 7 days" | "the last 30 days". */
export function windowLabel(days) {
  const value = normalizeWindow(days);
  return value === 1 ? "the last 24 hours" : `the last ${value} days`;
}

/** Quakes at or above the threshold; unknown magnitudes only under "All". */
export function filterQuakes(quakes, minMag) {
  const threshold = Number(minMag) || 0;
  if (threshold === 0) return quakes.slice();
  return quakes.filter((q) => q.mag != null && q.mag >= threshold);
}

const ALERT_LEVELS = ["green", "yellow", "orange", "red"];

/**
 * USGS PAGER alert level and tsunami flag as renderable badges. An event can
 * carry both. Unknown levels are ignored rather than shown as a mystery chip.
 */
export function quakeBadges(quake) {
  const badges = [];
  const level = quake.alert;
  if (typeof level === "string" && ALERT_LEVELS.includes(level)) {
    const title = level[0].toUpperCase() + level.slice(1);
    badges.push({ kind: `alert-${level}`, label: `${title} alert`, short: level[0].toUpperCase() });
  }
  if (quake.tsunami) badges.push({ kind: "tsunami", label: "Tsunami possible", short: "Tsunami" });
  return badges;
}

/**
 * One list row: "M 5.1", relative time ("3 h ago"), and the full Manila date
 * for hover — the list says how recent a quake is, not just its clock time.
 */
export function quakeRowCopy(quake, now = Date.now()) {
  const mag = quake.mag == null ? "M ?" : `M ${quake.mag.toFixed(1)}`;
  const relative = relativeTime(quake.time, now);
  const badges = quakeBadges(quake);
  const badgeText = badges.length ? `, ${badges.map((b) => b.label).join(", ")}` : "";
  return {
    mag,
    place: quake.place,
    time: relative,
    timeTitle: formatManilaFull(quake.time),
    badges,
    label: `${mag} earthquake, ${quake.place}, ${relative === "unknown" ? "time unknown" : relative}${badgeText}`,
  };
}

/**
 * The one sentence to show when nothing is drawn, or null. Window-aware so an
 * empty 24 h view does not claim to be an empty week.
 */
export function emptyMessage({ status, filter, hasQuakes, windowDays = DEFAULT_WINDOW_DAYS }) {
  if (status === "empty") return `No earthquakes in ${windowLabel(windowDays)}.`;
  if (status === "ready" && hasQuakes && !filterQuakes(hasQuakes, filter).length) {
    return "No earthquakes match this filter.";
  }
  return null;
}

/**
 * The status sentence: an honest count that respects the active filter and the
 * selected window, e.g. "2 earthquakes at or above M 6.5 in the last 7 days
 * (5 total). Updated 16:00."
 */
export function countSummary({ total, shown, filter, windowDays = DEFAULT_WINDOW_DAYS, fetchedAt }) {
  const threshold = Number(filter) || 0;
  const count = threshold ? shown : total;
  const noun = `earthquake${count === 1 ? "" : "s"}`;
  let text;
  if (threshold) {
    text = `${count} ${noun} at or above M ${threshold.toFixed(1)} in ${windowLabel(windowDays)} (${total} total).`;
  } else {
    text = `${count} ${noun} in ${windowLabel(windowDays)}.`;
  }
  return fetchedAt ? `${text} Updated ${formatManila(fetchedAt)}.` : text;
}

/**
 * Brand/panel state word and copy from the load state.
 *
 * Honesty rules: "Live" only while the data is inside the ttl, "Stale" when
 * older data is still on the map, and "Offline" only when the last request
 * failed and there is nothing cached to show.
 */
export function panelStatusCopy({ status, fetchedAt, now = Date.now() }) {
  if (status === "loading") return { state: "loading", text: "Updating…" };
  if (status === "error") {
    if (fetchedAt == null) return { state: "offline", text: "Offline · no data yet" };
    return { state: "stale", text: `Stale · updated ${formatManila(fetchedAt)}` };
  }
  if (status === "empty") return { state: "live", text: "Live · no recent quakes" };
  if (status === "ready" || status === "stale") {
    if (isStale(fetchedAt, now)) return { state: "stale", text: `Stale · updated ${formatManila(fetchedAt)}` };
    return { state: "live", text: `Live · updated ${formatManila(fetchedAt)}` };
  }
  return { state: "idle", text: "Starting…" };
}
