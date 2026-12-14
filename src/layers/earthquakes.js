import L from "leaflet";

import { magnitudeColor, quakeOpacity, quakeRadius } from "../ui/format.js";
import { DEFAULT_WINDOW_DAYS, filterQuakes } from "../ui/panel-state.js";
import { replayLook, replaySet } from "../ui/replay-data.js";

const RING = { color: "rgba(4, 10, 16, 0.85)", weight: 1.5 };
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const SELECTED_RING = { color: "#ffffff", weight: 2.5 };

/**
 * Draw quake circles on the map. The layer owns marker state; the caller
 * hands it a list whenever fresh data arrives and hears about clicks.
 */
export function mountEarthquakes(map, { onSelect } = {}) {
  const layer = L.layerGroup().addTo(map);
  let quakes = [];
  let windowDays = DEFAULT_WINDOW_DAYS;
  let minMag = 0;
  let selected = null;
  let clock = null; // replay time, or null for the normal view
  let replayed = [];

  function styleFor(quake) {
    const isSelected = quake.id === selected?.id;
    return {
      ...(isSelected ? SELECTED_RING : RING),
      fillColor: magnitudeColor(quake.mag),
      fillOpacity: isSelected ? 0.95 : quakeOpacity(quake.time, windowDays),
    };
  }

  function circle(quake) {
    const marker = L.circleMarker([quake.lat, quake.lon], {
      ...styleFor(quake),
      radius: quakeRadius(quake.mag),
      bubblingMouseEvents: false,
      className: "quake-circle",
    });
    return marker.on("click", () => onSelect?.(quake.id));
  }

  function draw() {
    layer.clearLayers();
    if (clock != null) {
      replayed = replaySet(filterQuakes(quakes, minMag)).map((quake) => ({ quake, marker: circle(quake) }));
      drawReplay();
      return;
    }
    // Oldest first, so the newest circle ends up on top of an overlap. The
    // selected one goes last, even when the filter or time window leaves it out.
    const shown = filterQuakes(quakes, minMag).reverse();
    const order = selected ? [...shown.filter((q) => q.id !== selected.id), selected] : shown;
    for (const quake of order) layer.addLayer(circle(quake));
  }

  function drawReplay() {
    for (const entry of replayed) {
      const { quake, marker } = entry;
      const look = replayLook(quake, clock, windowDays);
      if (!look) {
        layer.removeLayer(marker);
        continue;
      }
      if (!layer.hasLayer(marker)) layer.addLayer(marker);
      const key = `${look.opacity} ${look.scale}`;
      if (entry.key === key) continue; // settled circles cost nothing
      entry.key = key;
      marker.setStyle({ fillOpacity: quake.id === selected?.id ? 0.95 : look.opacity });
      marker.setRadius(quakeRadius(quake.mag) * (reducedMotion.matches ? 1 : look.scale));
    }
  }

  return {
    setQuakes(next, nextWindowDays) {
      quakes = next;
      windowDays = nextWindowDays;
      draw();
    },

    setFilter(nextMinMag) {
      minMag = Number(nextMinMag) || 0;
      draw();
    },

    setVisible(visible) {
      if (visible) layer.addTo(map);
      else layer.remove();
    },

    /** Show the map as it was at `time`, or return to normal with `null`. */
    replayAt(time) {
      const entering = clock == null || time == null;
      clock = time;
      if (entering) draw();
      else drawReplay();
    },

    /** Ring one quake, or none with `null`. */
    select(quake) {
      selected = quake;
      draw();
    },
  };
}
