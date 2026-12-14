import L from "leaflet";

import { compass, describeWeatherCode, formatManila, shortWeekday } from "../ui/format.js";
import { detailRows } from "../ui/detail-parts.js";
import { errorContent, loadingContent } from "../ui/states.js";
import { loadWeather } from "./weather-data.js";

const PIN_ICON = L.divIcon({
  className: "weather-pin",
  html: '<span class="weather-pin-dot"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/** "2026-12-07T14:00" -> "14:00"; "—" when the timestamp is unexpected. */
function hourLabel(time) {
  const match = /T(\d{2}:\d{2})/.exec(String(time ?? ""));
  return match ? match[1] : "—";
}

const chanceLabel = (chance) => (typeof chance === "number" ? `${Math.round(chance)}%` : "—");
const tempLabel = (value) => (typeof value === "number" ? `${Math.round(value)}°` : "—");

function rainStrip(hourly) {
  const strip = document.createElement("ol");
  strip.className = "wx-strip";
  strip.setAttribute("aria-label", "Rain chance over the next 12 hours");

  for (const hour of hourly) {
    const chance = typeof hour.chance === "number" ? Math.max(0, Math.min(100, hour.chance)) : null;
    const label = hourLabel(hour.time);

    const item = document.createElement("li");
    item.className = "wx-bar";
    item.style.setProperty("--chance", String(chance ?? 0));
    if (chance === null) item.classList.add("is-unknown");

    const pct = document.createElement("span");
    pct.className = "wx-bar-pct";
    pct.textContent = chanceLabel(hour.chance);
    pct.setAttribute("aria-hidden", "true");

    const track = document.createElement("span");
    track.className = "wx-bar-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "wx-bar-fill";
    track.append(fill);

    const time = document.createElement("span");
    time.className = "wx-bar-hour";
    time.textContent = label.slice(0, 2);
    time.setAttribute("aria-hidden", "true");

    const spoken = document.createElement("span");
    spoken.className = "sr-only";
    spoken.textContent = `${label}, ${chanceLabel(hour.chance)} chance of rain`;

    item.append(pct, track, time, spoken);
    strip.append(item);
  }

  return strip;
}

function forecastRow(day, today) {
  const row = document.createElement("li");
  row.className = "wx-day";

  const name = document.createElement("span");
  name.className = "wx-day-name";
  name.textContent = shortWeekday(day.date, today);

  const desc = document.createElement("span");
  desc.className = "wx-day-desc";
  desc.textContent = describeWeatherCode(day.code);

  const rain = document.createElement("span");
  rain.className = "wx-day-rain";
  rain.textContent = chanceLabel(day.rainChance);
  rain.title = typeof day.rainMm === "number" ? `${day.rainMm.toFixed(1)} mm expected` : "";

  const temp = document.createElement("span");
  temp.className = "wx-day-temp";
  const lo = document.createElement("span");
  lo.className = "wx-temp-lo";
  lo.textContent = tempLabel(day.minC);
  const hi = document.createElement("span");
  hi.className = "wx-temp-hi";
  hi.textContent = tempLabel(day.maxC);
  temp.append(lo, hi);

  row.append(name, desc, rain, temp);
  return row;
}

function weatherContent(result, lat, lon) {
  const el = document.createElement("div");

  const lead = document.createElement("p");
  lead.className = "detail-lead";
  const temp = document.createElement("strong");
  temp.textContent = `${result.tempC.toFixed(1)} °C`;
  const condition = document.createElement("span");
  condition.textContent = describeWeatherCode(result.code);
  lead.append(temp, condition);

  const number = (value, format) => (typeof value === "number" ? format(value) : "Unknown");
  el.append(
    lead,
    detailRows([
      ["Feels like", number(result.feelsC, (v) => `${v.toFixed(1)} °C`)],
      ["Rain", number(result.rainMm, (v) => `${v.toFixed(1)} mm`)],
      ["Wind", number(result.windKmh, (v) => `${Math.round(v)} km/h ${compass(result.windDirDeg)}`)],
      ["Coordinates", `${lat.toFixed(2)}, ${lon.toFixed(2)}`],
    ]),
  );

  if (result.hourly?.length) {
    const title = document.createElement("h3");
    title.textContent = "Chance of rain, next 12 hours";
    el.append(title, rainStrip(result.hourly));
  }

  if (result.daily?.length) {
    const title = document.createElement("h3");
    title.textContent = "7-day forecast";
    const days = document.createElement("ul");
    days.className = "wx-days";
    const today = result.time ? String(result.time).slice(0, 10) : undefined;
    for (const day of result.daily) days.append(forecastRow(day, today));
    el.append(title, days);
  }

  const foot = document.createElement("p");
  foot.className = "detail-foot";
  foot.textContent = `Open-Meteo, fetched at ${formatManila(result.fetchedAt)}`;
  el.append(foot);
  return el;
}

/**
 * One reusable pin plus the weather detail. The caller decides when to call
 * `show` and where the detail goes (`onOpen`); this module owns the loading,
 * error, and success states inside it.
 */
export function mountWeather(map, { onOpen } = {}) {
  const marker = L.marker([0, 0], { icon: PIN_ICON, keyboard: false, interactive: false });
  let enabled = true;
  let requestId = 0;

  async function load(body, lat, lon) {
    const id = ++requestId;
    body.replaceChildren(loadingContent("Loading weather…"));
    try {
      const result = await loadWeather(lat, lon);
      if (id === requestId) body.replaceChildren(weatherContent(result, lat, lon));
    } catch {
      if (id === requestId) body.replaceChildren(errorContent("Couldn't load weather. Check your connection.", () => load(body, lat, lon)));
    }
  }

  return {
    /** `intro` is an element to keep above the weather. */
    show(lat, lon, { name = "Weather here", intro = null } = {}) {
      marker.setLatLng([lat, lon]).addTo(map);
      const body = document.createElement("div");
      const slot = document.createElement("div");
      if (intro) {
        const title = document.createElement("h3");
        title.textContent = "Weather now";
        body.append(intro, title);
      }
      body.append(slot);
      onOpen?.({ title: name, body });
      load(slot, lat, lon);
    },

    /** Drop the pin and ignore any response still on its way. */
    clear() {
      requestId += 1;
      marker.remove();
    },

    setEnabled(next) {
      enabled = next;
    },

    isEnabled() {
      return enabled;
    },
  };
}
