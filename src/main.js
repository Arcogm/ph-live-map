import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { loadEarthquakes, mountEarthquakes } from "./layers/earthquakes.js";
import { mountLandMask } from "./layers/philippines-mask.js";
import { mountWeather } from "./layers/weather.js";
import philippinesGeo from "./data/philippines.geo.json";
import { DEFAULT_WINDOW_DAYS, normalizeWindow } from "./ui/panel-state.js";
import { mountFreshness } from "./ui/freshness.js";
import { mountPanel } from "./ui/panel.js";
import { mountSearch } from "./ui/search.js";

const PH_CENTER = [12.6, 122.2];

// The map is about the Philippines only. Panning and zooming stop at the
// edges of the USGS box around the country, and the minimum zoom is pinned to
// the level where that box fits the viewport, so the view can never zoom out
// far enough to become a map of Asia.
const PH_BOUNDS = L.latLngBounds(
  [4, 116],
  [22, 128],
);

const ESRI_ATTRIBUTION =
  'Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const width = document.documentElement.clientWidth;
const isPhone = width < 760;

// Start on the country: `getBoundsZoom` picks the tightest integer zoom that
// still contains the box, and that same zoom becomes the floor. Panning is
// clamped to the bounds, so the user can zoom in but never back out past the
// Philippines into the rest of Asia.
const map = L.map("map", {
  center: PH_CENTER,
  zoom: 6,
  minZoom: 3,
  maxZoom: 13,
  maxBounds: PH_BOUNDS,
  maxBoundsViscosity: 1,
  zoomControl: false,
  worldCopyJump: false,
  attributionControl: true,
});

const countryZoom = map.getBoundsZoom(PH_BOUNDS);
map.setMinZoom(countryZoom);
map.setView(PH_BOUNDS.getCenter(), countryZoom);
map.setMaxBounds(PH_BOUNDS);

// A rotation or window resize changes how much of the box fits, so recompute
// the floor instead of keeping the floor from the old viewport.
map.on("resize", () => {
  const next = map.getBoundsZoom(PH_BOUNDS);
  map.setMinZoom(next);
  if (map.getZoom() < next) map.setZoom(next);
});

// Keep popups clear of the brand block on phones, where it spans the top.
const POPUP_PADDING = isPhone
  ? { autoPanPaddingTopLeft: [12, 92], autoPanPaddingBottomRight: [12, 40] }
  : { autoPanPaddingTopLeft: [332, 16], autoPanPaddingBottomRight: [16, 16] };

// CARTO began watermarking keyless basemap tiles with "API KEY REQUIRED"
// (verified 2026-11-27), so the dark basemap is Esri's keyless Dark Gray
// Canvas plus its label reference layer.
L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
  {
    attribution: ESRI_ATTRIBUTION,
    maxZoom: 16,
    maxNativeZoom: 16,
  },
).addTo(map);

// Labels get their own pane under the mask so that only labels on Philippine
// ground (inside the mask holes) survive; foreign labels are painted over.
map.createPane("labels").style.zIndex = "340";

L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 16,
    maxNativeZoom: 16,
    pane: "labels",
  },
).addTo(map);

L.control.zoom({ position: "topright" }).addTo(map);
L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);

// Hide the rest of the world: the basemap stays for the country's texture,
// and a mask in its own pane (above tiles and labels, below quakes) paints
// over everything that is not the Philippines.
mountLandMask(map, philippinesGeo);

/* ---------- layers ---------- */

const earthquakes = mountEarthquakes(map, POPUP_PADDING);
const weather = mountWeather(map, POPUP_PADDING);

// Weather only on a deliberate map click: never on hover, never when the
// click belonged to a quake circle (circle markers stop bubbling, and this
// second check catches anything that slips through).
map.on("click", (event) => {
  if (!weather.isEnabled()) return;
  if (event.sourceTarget !== map) return;
  weather.show(event.latlng.lat, event.latlng.lng);
});

/* ---------- state ---------- */

const state = {
  status: "idle",
  quakes: [],
  fetchedAt: null,
  lastError: null,
  inFlight: false,
  windowDays: DEFAULT_WINDOW_DAYS,
};

/* ---------- panel ---------- */

const panel = mountPanel({
  onRefresh: () => refresh({ force: true }),
  onToggleQuakes: (visible) => earthquakes.setVisible(visible),
  onToggleWeather: (enabled) => weather.setEnabled(enabled),
  onFilter: (minMag) => earthquakes.setFilter(minMag),
  onWindow: (days) => {
    state.windowDays = normalizeWindow(days);
    refresh({ force: true });
  },
  onSelectQuake: (id, { closeSheet } = {}) => {
    if (closeSheet) panel.close({ restoreFocus: false });
    earthquakes.focusQuake(id);
  },
});

// Picking a place from search flies there and opens the weather popup, the
// same result as clicking the map but reachable from the keyboard. The phone
// sheet is dismissed first so the popup is not hidden behind it, and the
// popup waits for the flight to settle so Leaflet auto-pans against the final
// position instead of a mid-animation one.
const PLACE_ZOOM = 9;

mountSearch({
  onSelect: (place) => {
    panel.close({ restoreFocus: false });
    const target = L.latLng(place.lat, place.lon);
    const reveal = () => weather.show(place.lat, place.lon);

    if (map.getCenter().equals(target) && map.getZoom() === PLACE_ZOOM) {
      reveal();
      return;
    }

    let opened = false;
    const openOnce = () => {
      if (opened) return;
      opened = true;
      reveal();
    };

    map.once("moveend", openOnce);
    map.flyTo(target, PLACE_ZOOM, { duration: 0.8 });
    // A fly that resolves without a move (already framed) still needs the popup.
    setTimeout(openOnce, 1000);
  },
});

/* ---------- loading ---------- */

function pushStatus() {
  panel.setStatus({ status: state.status, fetchedAt: state.fetchedAt, lastError: state.lastError });
}

function showMapMessage(message, onRetry) {
  let card = document.getElementById("map-error");
  if (!card) {
    card = document.createElement("div");
    card.id = "map-error";
    card.className = "map-message";
    card.setAttribute("role", "alert");
    document.body.append(card);
  }
  card.replaceChildren();

  const text = document.createElement("p");
  text.textContent = message;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "button button-small";
  retry.textContent = "Try again";
  retry.addEventListener("click", () => {
    card.remove();
    onRetry?.();
  });

  card.append(text, retry);
}

const clearMapMessage = () => document.getElementById("map-error")?.remove();

async function refresh({ force = false } = {}) {
  if (state.inFlight) return;
  state.inFlight = true;
  state.status = "loading";
  pushStatus();

  try {
    const { quakes, fetchedAt } = await loadEarthquakes({ force, windowDays: state.windowDays });
    state.quakes = quakes;
    state.fetchedAt = fetchedAt;
    state.lastError = null;
    state.status = quakes.length ? "ready" : "empty";

    earthquakes.setQuakes(quakes);
    panel.setQuakes(quakes);
    panel.setWindow(state.windowDays);
    clearMapMessage();
  } catch (error) {
    state.lastError = error;
    state.status = "error";
    if (!state.fetchedAt) {
      showMapMessage("Could not load earthquakes. Check your connection and try again.", () =>
        refresh({ force: true }),
      );
    }
  } finally {
    state.inFlight = false;
    pushStatus();
  }
}

refresh();

/* ---------- freshness ---------- */

// While the tab is visible, pick up new quakes once data passes five
// minutes. A hidden tab costs nothing; coming back checks immediately.
const freshness = mountFreshness({
  getFetchedAt: () => state.fetchedAt,
  canRefresh: () => !state.inFlight,
  refresh: () => refresh(),
});
freshness.start();
