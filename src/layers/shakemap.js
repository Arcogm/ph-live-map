import L from "leaflet";

/**
 * The USGS shaking map for the open quake. Its pane sits above the basemap
 * and below the land mask, so only Philippine land is colored.
 */
export function mountShakeMap(map) {
  const pane = map.createPane("shakemap");
  pane.style.zIndex = "340";
  pane.style.pointerEvents = "none";
  let image = null;

  function clear() {
    image?.remove();
    image = null;
  }

  return {
    clear,
    show({ url, bounds }) {
      clear();
      image = L.imageOverlay(url, bounds, { pane: "shakemap", opacity: 0.7 }).addTo(map);
    },
  };
}
