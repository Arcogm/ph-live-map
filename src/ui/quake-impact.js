import { CITIES } from "../data/cities.js";
import { loadImpact } from "../layers/quake-impact.js";
import { distanceKm, nearestCities } from "../utils/geo.js";
import { detailRows } from "./detail-parts.js";
import { INTENSITY_LEVELS, intensity } from "./intensity.js";
import { errorContent, loadingContent } from "./states.js";

/** "651 people told USGS they felt it. Strongest report: violent (IX)." */
export function feltLine({ felt, cdi }) {
  if (!felt) return null;
  const who = `${felt.toLocaleString("en-US")} ${felt === 1 ? "person" : "people"} told USGS they felt it.`;
  const level = cdi ? intensity(cdi) : null;
  return level ? `${who} Strongest report: ${level.label.toLowerCase()} (${level.roman}).` : who;
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

/** Key for the colors the ShakeMap puts on the map. */
function intensityKey() {
  const key = element("div", "mmi-key");
  key.setAttribute("role", "img");
  key.setAttribute("aria-label", "Map colors run from weak, pale blue, through strong, yellow, to extreme, dark red");
  const bar = element("div", "mmi-key-bar");
  for (const level of INTENSITY_LEVELS.slice(1)) {
    const step = element("span");
    step.style.background = level.color;
    bar.append(step);
  }
  const labels = element("div", "mmi-key-labels");
  labels.append(element("span", "", "Weak"), element("span", "", "Strong"), element("span", "", "Extreme"));
  key.append(bar, labels);
  return key;
}

function impactContent(impact) {
  const el = element("div");
  if (impact.exposure) el.append(element("p", "detail-note", impact.exposure));
  if (impact.overlay) el.append(intensityKey());

  if (impact.cities.length) {
    el.append(element("h3", "", "Strongest estimated shaking"));
    const list = element("ul", "city-rows");
    for (const city of impact.cities) {
      const level = intensity(city.mmi);
      const row = element("li");
      const value = element("span", "mmi", level.text);
      value.style.setProperty("--c", level.color);
      row.append(element("span", "", city.name), value);
      list.append(row);
    }
    el.append(list);
  }
  return el;
}

/**
 * "Did this affect people?" for one quake. Feed fields show at once; the
 * per-event files load only when USGS has made a shaking estimate. The caller
 * draws the overlay; nothing is reported once the section has left the page.
 * `visitor` is their { lat, lon }, if they have shared it.
 */
export function impactSection(quake, { onOverlay, visitor } = {}) {
  const section = element("section");
  section.append(element("h3", "", "Shaking"));

  const estimate = intensity(quake.mmi);
  if (estimate) section.append(element("p", "detail-note", `USGS estimates up to ${estimate.label.toLowerCase()} shaking (${estimate.roman}).`));
  const felt = feltLine(quake);
  if (felt) section.append(element("p", "detail-note", felt));
  if (!estimate && !felt) {
    section.append(
      element("p", "detail-note", "USGS has no shaking estimate or felt reports. That is common for smaller and offshore earthquakes."),
    );
  }

  if (estimate) {
    const slot = element("div");
    section.append(slot);
    const load = async () => {
      slot.replaceChildren(loadingContent("Loading shaking details…"));
      try {
        const impact = await loadImpact(quake.id);
        if (!slot.isConnected) return;
        slot.replaceChildren(impactContent(impact));
        if (impact.overlay) onOverlay?.(impact.overlay);
      } catch {
        slot.replaceChildren(errorContent("Couldn't load shaking details.", load));
      }
    };
    load();
  }

  const distances = nearestCities(quake, CITIES).map((city) => [city.name, `${city.km} km`]);
  if (visitor) distances.unshift(["You", `${Math.round(distanceKm(quake, visitor))} km`]);
  section.append(element("h3", "", visitor ? "Distance to you and nearby cities" : "Nearest cities"), detailRows(distances));
  return section;
}
