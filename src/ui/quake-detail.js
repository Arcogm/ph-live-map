import { detailRows } from "./detail-parts.js";
import { formatManilaFull, magnitudeColor, placeParts, relativeTime } from "./format.js";
import { quakeBadges } from "./panel-state.js";
import { impactSection } from "./quake-impact.js";

/** Alert and tsunami chips, or null when the quake has none. */
export function badgeList(quake) {
  const badges = quakeBadges(quake);
  if (!badges.length) return null;
  const list = document.createElement("ul");
  list.className = "q-badges";
  for (const badge of badges) {
    const item = document.createElement("li");
    item.className = `q-badge q-badge-${badge.kind}`;
    item.textContent = badge.label;
    list.append(item);
  }
  return list;
}

/**
 * The detail view for one quake: `{ title, body }` for the panel. `onOverlay`
 * receives the ShakeMap image to draw, if there is one; `visitor` is the
 * visitor's { lat, lon }, if shared.
 */
export function quakeDetail(quake, { onOverlay, visitor } = {}) {
  const { name, offset } = placeParts(quake.place);
  const body = document.createElement("div");

  const lead = document.createElement("p");
  lead.className = "detail-lead";
  const mag = document.createElement("strong");
  mag.style.setProperty("--c", magnitudeColor(quake.mag));
  mag.textContent = quake.mag == null ? "Magnitude unknown" : `Magnitude ${quake.mag.toFixed(1)}`;
  const when = document.createElement("span");
  when.textContent = relativeTime(quake.time) === "unknown" ? "Time unknown" : relativeTime(quake.time);
  lead.append(mag, when);
  body.append(lead);

  const badges = badgeList(quake);
  if (badges) body.append(badges);

  body.append(impactSection(quake, { onOverlay, visitor }));

  const heading = document.createElement("h3");
  heading.textContent = "Time and depth";
  body.append(heading);
  const rows = [
    ["Manila time", formatManilaFull(quake.time)],
    ["Depth", quake.depthKm == null ? "Unknown" : `${quake.depthKm.toFixed(1)} km`],
    ["Coordinates", `${quake.lat.toFixed(2)}, ${quake.lon.toFixed(2)}`],
  ];
  body.append(detailRows(rows));

  if (quake.url) {
    const foot = document.createElement("p");
    foot.className = "detail-foot";
    const link = document.createElement("a");
    link.href = quake.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "See the full report on USGS";
    foot.append(link);
    body.append(foot);
  }

  return { title: offset ? `${offset} of ${name}` : name, body };
}
