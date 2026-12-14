import L from "leaflet";

import { magnitudeColor, quakeOpacity, quakeRadius } from "../ui/format.js";
import { DEFAULT_WINDOW_DAYS, filterQuakes } from "../ui/panel-state.js";

const RING = { color: "rgba(4, 10, 16, 0.85)", weight: 1.5 };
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

  function styleFor(quake) {
    const isSelected = quake.id === selected?.id;
    return {
      ...(isSelected ? SELECTED_RING : RING),
      fillColor: magnitudeColor(quake.mag),
      fillOpacity: isSelected ? 0.95 : quakeOpacity(quake.time, windowDays),
    };
  }

  function draw() {
    layer.clearLayers();
    // Oldest first, so the newest circle ends up on top of an overlap. The
    // selected one goes last, even when the filter or time window leaves it out.
    const shown = filterQuakes(quakes, minMag).reverse();
    const order = selected ? [...shown.filter((q) => q.id !== selected.id), selected] : shown;
    for (const quake of order) {
      const marker = L.circleMarker([quake.lat, quake.lon], {
        ...styleFor(quake),
        radius: quakeRadius(quake.mag),
        bubblingMouseEvents: false,
        className: "quake-circle",
      });
      marker.on("click", () => onSelect?.(quake.id));
      layer.addLayer(marker);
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

    /** Ring one quake, or none with `null`. */
    select(quake) {
      selected = quake;
      draw();
    },
  };
}
