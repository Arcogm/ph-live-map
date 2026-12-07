// Pure geometry for the "only the Philippines is visible" mask. No Leaflet
// import, so this stays testable under `node --test`.
//
// The basemap is a world map, so the country is cut out of a covering ring
// instead of being drawn on top of Asia. Leaflet renders polygons with
// `fill-rule: evenodd` (see the `Path` options in leaflet-src.js), so one
// outer ring plus every Philippine island ring as a hole fills the whole map
// except the country — including any lake holes, which nest a level deeper.

export const MASK_COLOR = "#0b0f14";

// The view is clamped to the country box in main.js, so a ring well outside
// it covers every pixel the user can ever see, at a four-point path cost.
// It has to clear the widest possible view, which is an ultrawide viewport
// zoomed out until the box's height fills the screen: at that zoom the
// window can span ~70° of longitude either side of the country.
const PAD_RING = [
  [40, -35],
  [205, -35],
  [205, 60],
  [40, 60],
];

/** GeoJSON Feature -> ring list for one evenodd polygon, in [lon, lat] order. */
export function buildMaskRings(feature) {
  const geometry = feature?.geometry;
  if (!geometry) return [];

  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates ?? [];

  const rings = [];
  for (const polygon of polygons) {
    for (const ring of polygon) {
      if (Array.isArray(ring) && ring.length >= 3) rings.push(ring);
    }
  }

  return rings.length ? [PAD_RING, ...rings] : [];
}

/**
 * Evenodd parity over the whole ring list: true where the mask paints, i.e.
 * everywhere that is not the Philippines. Keeps the promise measurable.
 */
export function isMasked(rings, [lon, lat]) {
  let inside = false;

  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const crosses = yi > lat !== yj > lat;
      if (crosses && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
  }

  return inside;
}
