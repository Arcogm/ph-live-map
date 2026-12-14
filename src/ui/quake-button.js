import { magnitudeColor, placeParts } from "./format.js";
import { quakeRowCopy } from "./panel-state.js";
import { badgeList } from "./quake-detail.js";

/**
 * One quake as a button: magnitude, town, offset, badges, and how long ago.
 * `note` replaces the offset line, e.g. with the distance from the visitor.
 */
export function quakeButton(quake, onSelect, { note } = {}) {
  const copy = quakeRowCopy(quake);
  const { name, offset } = placeParts(quake.place);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "quake-item";
  button.dataset.quakeId = quake.id;
  button.style.setProperty("--c", magnitudeColor(quake.mag));
  button.title = copy.timeTitle;
  button.setAttribute("aria-label", note ? `${copy.label}, ${note}` : copy.label);

  const part = (className, text) => {
    const el = document.createElement("span");
    el.className = className;
    el.textContent = text;
    return el;
  };
  button.append(
    part("q-mag", quake.mag == null ? "?" : quake.mag.toFixed(1)),
    part("q-place", name),
    part("q-time", copy.time),
  );
  const second = note ?? offset;
  if (second) button.append(part("q-offset", second));
  const badges = badgeList(quake);
  if (badges) button.append(badges);

  button.addEventListener("click", () => onSelect?.(quake.id));
  return button;
}
