import L from "leaflet";

import { compass, describeWeatherCode, formatManila, shortWeekday } from "../ui/format.js";
import { loadWeather } from "./weather-data.js";

export { buildWeatherUrl, loadWeather, roundCoord, toWeather } from "./weather-data.js";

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
    time.textContent = label;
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

function weatherPopupContent(result, lat, lon) {
  const el = document.createElement("div");
  el.className = "popup weather-popup";

  const title = document.createElement("h3");
  title.textContent = `${result.tempC.toFixed(1)} °C`;
  const condition = document.createElement("p");
  condition.className = "popup-condition";
  condition.textContent = describeWeatherCode(result.code);

  const details = document.createElement("dl");
  const addRow = (label, value) => {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    details.append(dt, dd);
  };

  addRow("Feels like", `${Number(result.feelsC).toFixed(1)} °C`);
  addRow("Rain", `${Number(result.rainMm).toFixed(1)} mm`);
  addRow("Wind", `${Math.round(result.windKmh)} km/h ${compass(result.windDirDeg)}`);
  addRow("At", `${lat.toFixed(2)}, ${lon.toFixed(2)}`);
  addRow("Manila time", formatManila(result.time));

  const foot = document.createElement("p");
  foot.className = "popup-foot";
  foot.textContent = result.fromCache ? "Cached result · Open-Meteo" : "Open-Meteo";

  el.append(title, condition, details);

  if (result.hourly?.length) {
    const hoursTitle = document.createElement("h4");
    hoursTitle.className = "wx-title";
    hoursTitle.textContent = "Next 12 hours";
    el.append(hoursTitle, rainStrip(result.hourly));
  }

  if (result.daily?.length) {
    const daysTitle = document.createElement("h4");
    daysTitle.className = "wx-title";
    daysTitle.textContent = "7-day forecast";

    const days = document.createElement("ul");
    days.className = "wx-days";
    days.setAttribute("aria-label", "Seven-day forecast");
    const today = result.time ? String(result.time).slice(0, 10) : undefined;
    for (const day of result.daily) days.append(forecastRow(day, today));

    el.append(daysTitle, days);
  }

  el.append(foot);
  return el;
}

function popupShell(children) {
  const wrap = document.createElement("div");
  wrap.className = "popup";
  wrap.append(...children);
  return wrap;
}

/**
 * One reusable pin and popup. The map click handler decides when to call
 * `show`; this module owns the loading/error/success states.
 */
export function mountWeather(map, popupOptions = {}) {
  const marker = L.marker([0, 0], { icon: PIN_ICON, keyboard: false, bubble: false });
  const popup = L.popup({ closeButton: true, offset: [0, -2], maxWidth: 320, ...popupOptions });
  let enabled = true;
  let requestId = 0;

  function openAt(lat, lon) {
    marker.setLatLng([lat, lon]);
    if (!map.hasLayer(marker)) marker.addTo(map);
    popup.setLatLng([lat, lon]).setContent(popupShell([]));
    marker.bindPopup(popup);
    marker.openPopup();
  }

  function setContent(el) {
    popup.setContent(el);
    popup.update();
  }

  async function show(lat, lon) {
    const id = ++requestId;
    openAt(lat, lon);

    const loading = popupShell([]);
    const row = document.createElement("p");
    row.className = "status-loading";
    const spin = document.createElement("span");
    spin.className = "spinner";
    spin.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = "Loading weather…";
    row.append(spin, label);
    loading.append(row);
    setContent(loading);

    try {
      const result = await loadWeather(lat, lon);
      if (id !== requestId) return;
      setContent(weatherPopupContent(result, lat, lon));
    } catch {
      if (id !== requestId) return;
      const failed = popupShell([]);
      const msg = document.createElement("p");
      msg.className = "popup-error";
      msg.textContent = "Couldn't load weather.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "button button-small popup-retry";
      retry.textContent = "Try again";
      retry.addEventListener("click", () => show(lat, lon));
      failed.append(msg, retry);
      setContent(failed);
    }
  }

  return {
    setEnabled(nextEnabled) {
      enabled = nextEnabled;
      if (!enabled) {
        map.removeLayer(marker);
        map.closePopup(popup);
      }
    },

    isEnabled() {
      return enabled;
    },

    show,

    getPin() {
      return marker;
    },
  };
}
