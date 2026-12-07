import L from "leaflet";

import { MASK_COLOR, buildMaskRings } from "./philippines-geo.js";

/**
 * Paint the mask above the basemap and its labels but below the quake
 * overlay (z-index 400), so the country is the only visible geography while
 * Philippine place labels — which sit inside the island holes — still show.
 */
export function mountLandMask(map, feature) {
  const rings = buildMaskRings(feature);
  if (!rings.length) return null;

  const pane = map.createPane("land-mask");
  pane.style.zIndex = "350";
  pane.style.pointerEvents = "none";

  return L.polygon(
    rings.map((ring) => ring.map(([lon, lat]) => [lat, lon])),
    {
      pane: "land-mask",
      color: "rgba(148, 163, 184, 0.3)",
      weight: 1,
      fillColor: MASK_COLOR,
      fillOpacity: 1,
      interactive: false,
    },
  ).addTo(map);
}
