const MANILA = "Asia/Manila";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: MANILA,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const fullFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: MANILA,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const toDate = (value) => (value instanceof Date ? value : new Date(value));

/** "16:00" in Asia/Manila; "—" when the value is missing or invalid. */
export function formatManila(value) {
  if (value == null) return "—";
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  return timeFormat.format(date);
}

/** "27 Nov 2026, 16:00" in Asia/Manila; "—" when missing or invalid. */
export function formatManilaFull(value) {
  if (value == null) return "—";
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  return fullFormat.format(date);
}

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: MANILA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const weekdayFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: MANILA,
  weekday: "short",
});

// A bare "YYYY-MM-DD" parses as UTC midnight, which is the wrong instant for
// a Manila calendar day, so anchor it to noon Manila (04:00 UTC) instead.
const dayKey = (value) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T04:00:00Z`) : toDate(value);
  if (Number.isNaN(date.getTime())) return null;
  return { key: dayKeyFormat.format(date), weekday: weekdayFormat.format(date) };
};

/** "Today" for the reference day, else the short weekday ("Tue"); "—" on bad input. */
export function shortWeekday(value, today = Date.now()) {
  const target = dayKey(value);
  const base = dayKey(today);
  if (!target || !base) return "—";
  return target.key === base.key ? "Today" : target.weekday;
}

const COMPASS_POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** Compass point for a bearing in degrees, 16 sectors. */
export function compass(degrees) {
  if (degrees == null || Number.isNaN(Number(degrees))) return "—";
  const normalized = ((Number(degrees) % 360) + 360) % 360;
  return COMPASS_POINTS[Math.round(normalized / 22.5) % 16];
}

const WEATHER_CODES = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Freezing fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Freezing drizzle",
  61: "Rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light showers",
  81: "Showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Thunderstorm with heavy hail",
};

export function describeWeatherCode(code) {
  return WEATHER_CODES[code] ?? "Unknown conditions";
}

/** "minor" | "light" | "moderate" | "strong" | "unknown" at spec thresholds. */
export function magnitudeBin(mag) {
  if (mag == null || Number.isNaN(Number(mag))) return "unknown";
  const value = Number(mag);
  if (value < 4.5) return "minor";
  if (value < 5.5) return "light";
  if (value < 6.5) return "moderate";
  return "strong";
}

/** Circle radius in pixels: 7 + magnitude x 2, or 7 when unknown. */
export function quakeRadius(mag) {
  if (mag == null || Number.isNaN(Number(mag))) return 7;
  return 7 + Number(mag) * 2;
}

/** "just now" | "N min ago" | "N h ago" | "N d ago" | "unknown". */
export function relativeTime(timestamp, now = Date.now()) {
  if (timestamp == null) return "unknown";
  const elapsed = Math.max(0, now - Number(timestamp));
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

export const MAG_COLORS = {
  minor: "#38bdf8",
  light: "#fbbf24",
  moderate: "#fb923c",
  strong: "#ef4444",
  unknown: "#94a3b8",
};

/** Map and list color for a magnitude. */
export const magnitudeColor = (mag) => MAG_COLORS[magnitudeBin(mag)];

/**
 * USGS place text split so the town can lead: "21 km ENE of Bagacay,
 * Philippines" -> { name: "Bagacay", offset: "21 km ENE" }. The country is
 * dropped only when it is the Philippines; other wording is left alone.
 */
export function placeParts(place) {
  const text = String(place).replace(/,\s*Philippines$/, "");
  const match = /^(\d+(?:\.\d+)?\s*km\s+[NSEW]{1,3})\s+of\s+(.+)$/.exec(text);
  return match ? { name: match[2], offset: match[1] } : { name: text, offset: null };
}

const NEWEST_OPACITY = 0.95;
const OLDEST_OPACITY = 0.4;

/** Circle opacity: newest quakes are brightest, the window's oldest faintest. */
export function quakeOpacity(time, windowDays, now = Date.now()) {
  if (time == null) return OLDEST_OPACITY;
  const age = Math.min(1, Math.max(0, (now - time) / (windowDays * 86_400_000)));
  return Number((NEWEST_OPACITY - (NEWEST_OPACITY - OLDEST_OPACITY) * age).toFixed(3));
}
