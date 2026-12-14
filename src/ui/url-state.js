import { inCoverage } from "../utils/geo.js";
import { DEFAULT_WINDOW_DAYS, WINDOWS } from "./panel-state.js";

const OURS = ["days", "mag", "radar", "quake", "volcano", "at"];
const MAGNITUDES = [4.5, 5.5, 6.5];
const VOLCANO_ID = /^EONET_\d{1,10}$/;
const QUAKE_ID = /^[a-z0-9_]{3,40}$/i;

function parsePoint(text) {
  const match = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(text ?? "");
  if (!match) return null;
  const point = { lat: Number(match[1]), lon: Number(match[2]) };
  return inCoverage(point) ? point : null;
}

/**
 * Address -> view. Anything missing or malformed becomes the default, so a
 * mangled link still opens the app. only one of `quake`, `volcano`, and `at` comes back.
 */
export function parseView(search) {
  const params = new URLSearchParams(search);
  const days = Number(params.get("days"));
  const mag = Number(params.get("mag"));
  const id = params.get("quake") ?? "";
  const quake = QUAKE_ID.test(id) ? id : null;
  const eventId = params.get("volcano") ?? "";
  const volcano = !quake && VOLCANO_ID.test(eventId) ? eventId : null;
  return {
    days: WINDOWS.includes(days) ? days : DEFAULT_WINDOW_DAYS,
    mag: MAGNITUDES.includes(mag) ? mag : 0,
    radar: params.get("radar") === "1",
    quake,
    volcano,
    at: quake || volcano ? null : parsePoint(params.get("at")),
  };
}

/** View -> "?days=30&quake=…", or "". Parameters that are not ours stay. */
export function buildSearch({ days, mag, radar, quake, volcano, at }, current = "") {
  const params = new URLSearchParams(current);
  for (const name of OURS) params.delete(name);
  if (days !== DEFAULT_WINDOW_DAYS) params.set("days", days);
  if (mag) params.set("mag", mag);
  if (radar) params.set("radar", "1");
  if (quake) params.set("quake", quake);
  else if (volcano) params.set("volcano", volcano);
  else if (at) params.set("at", `${Number(at.lat.toFixed(2))},${Number(at.lon.toFixed(2))}`);
  const text = params.toString().replaceAll("%2C", ",");
  return text ? `?${text}` : "";
}
