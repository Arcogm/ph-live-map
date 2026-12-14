import L from "leaflet";

import { mountFreshness } from "../ui/freshness.js";
import { loadVolcanoes } from "./volcano-data.js";

const HOUR = 60 * 60 * 1000;

function icon(selected) {
  return L.divIcon({
    className: `volcano${selected ? " is-selected" : ""}`,
    html: '<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M10 1.5 18.5 16.5H1.5Z" /></svg>',
    iconSize: [28, 28],
    iconAnchor: [14, 23], // the triangle's base sits on the summit
  });
}

/**
 * Volcanoes NASA lists as active, as triangles. Owns loading: `onChange` gets
 * { status, count } so a failure is reported, not shown as "none active".
 */
export function mountVolcanoes(map, { onSelect, onChange } = {}) {
  const layer = L.layerGroup().addTo(map);
  let volcanoes = [];
  let selectedId = null;
  let fetchedAt = null;
  let status = "loading"; // loading | ready | error
  let pending = null;

  function draw() {
    layer.clearLayers();
    for (const volcano of volcanoes) {
      L.marker([volcano.lat, volcano.lon], {
        icon: icon(volcano.id === selectedId),
        title: `${volcano.name}, active`,
        riseOnHover: true,
      })
        .on("click", () => onSelect?.(volcano))
        .on("keypress", ({ originalEvent }) => {
          // Leaflet makes markers focusable buttons but leaves the keys to us.
          if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
          originalEvent.preventDefault();
          onSelect?.(volcano);
        })
        .addTo(layer);
    }
  }

  /** Resolves once loading has settled, whichever way it went. */
  function load() {
    pending ??= loadVolcanoes()
      .then((next) => {
        volcanoes = next;
        status = "ready";
        draw();
      })
      .catch(() => {
        // Keep an earlier list: eruptions outlast a failed refresh.
        if (status !== "ready") status = "error";
      })
      .finally(() => {
        fetchedAt = Date.now();
        pending = null;
        onChange?.({ status, count: volcanoes.length });
      });
    return pending;
  }

  mountFreshness({ getFetchedAt: () => fetchedAt, refresh: load, ttl: HOUR }).start();

  return {
    load,
    find: (id) => volcanoes.find((volcano) => volcano.id === id),
    failed: () => status === "error",

    setVisible(visible) {
      if (!visible) {
        layer.remove();
        return;
      }
      layer.addTo(map);
      if (status === "error") load(); // turning it back on is a retry
    },

    /** Highlight one volcano, or none with `null`. */
    select(id) {
      if (id === selectedId) return;
      selectedId = id;
      draw();
    },
  };
}
