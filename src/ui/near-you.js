import { nearestQuakes } from "../utils/geo.js";
import { windowLabel } from "./panel-state.js";
import { quakeButton } from "./quake-button.js";

/** The quakes closest to the visitor, as the top of the "Near you" view. */
export function nearYouSection(point, { quakes, windowDays, loaded }, onSelect) {
  const section = document.createElement("section");
  const title = document.createElement("h3");
  title.textContent = `Nearest earthquakes in ${windowLabel(windowDays)}`;
  section.append(title);

  const near = nearestQuakes(point, quakes);
  if (!near.length) {
    const note = document.createElement("p");
    note.className = "detail-note";
    note.textContent = loaded ? "None recorded." : "Earthquakes haven't loaded yet.";
    section.append(note);
    return section;
  }

  const list = document.createElement("ul");
  list.className = "quake-list";
  for (const { quake, km } of near) {
    const item = document.createElement("li");
    item.append(quakeButton(quake, onSelect, { note: `${km} km from you` }));
    list.append(item);
  }
  section.append(list);
  return section;
}
