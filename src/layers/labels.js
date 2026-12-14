import L from "leaflet";

import { BASEMAP_LABEL_ZOOM, visibleCities } from "../data/cities.js";
import { buildMaskRings, tileHasLand } from "./philippines-geo.js";

const REFERENCE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";

/**
 * Place names, drawn above the land mask and the quakes so
 * neither the coast nor a circle hides them: a short
 * city list for the overview, then the basemap's labels once zoomed in. Only
 * label tiles with Philippine land are requested, so no foreign name appears.
 */
export function mountLabels(map, feature) {
  const pane = map.createPane("labels");
  pane.style.zIndex = "410";
  pane.style.pointerEvents = "none";

  const rings = buildMaskRings(feature);
  const ReferenceLayer = L.TileLayer.extend({
    getTileUrl(coords) {
      const bounds = this._tileCoordsToBounds(coords);
      const box = {
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      };
      return tileHasLand(rings, box)
        ? L.TileLayer.prototype.getTileUrl.call(this, coords)
        : L.Util.emptyImageUrl;
    },
  });
  new ReferenceLayer(REFERENCE_URL, {
    pane: "labels",
    minZoom: BASEMAP_LABEL_ZOOM,
    maxZoom: 16,
  }).addTo(map);

  const cities = L.layerGroup().addTo(map);
  let shown = "";
  function draw() {
    const next = visibleCities(map.getZoom());
    const key = next.map((city) => city.name).join();
    if (key === shown) return;
    shown = key;
    cities.clearLayers();
    for (const city of next) {
      const label = document.createElement("span");
      label.textContent = city.name;
      L.marker([city.lat, city.lon], {
        pane: "labels",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: "city-label", html: label, iconSize: [0, 0] }),
      }).addTo(cities);
    }
  }
  map.on("zoomend", draw);
  draw();
}
