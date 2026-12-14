import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { CITIES } from "./data/cities.js";
import philippinesGeo from "./data/philippines.geo.json";
import { mountEarthquakes } from "./layers/earthquakes.js";
import { mountLabels } from "./layers/labels.js";
import { mountLandMask } from "./layers/philippines-mask.js";
import { loadEarthquakes, loadQuake } from "./layers/quake-data.js";
import { mountRadar } from "./layers/radar.js";
import { mountShakeMap } from "./layers/shakemap.js";
import { mountVolcanoes } from "./layers/volcanoes.js";
import { mountWeather } from "./layers/weather.js";
import { mountFreshness } from "./ui/freshness.js";
import { SHEET_QUERY, mountPanel } from "./ui/panel.js";
import { nearYouSection } from "./ui/near-you.js";
import { filterQuakes } from "./ui/panel-state.js";
import { quakeDetail } from "./ui/quake-detail.js";
import { mountRadarBar } from "./ui/radar-bar.js";
import { mountReplay } from "./ui/replay.js";
import { mountSearch } from "./ui/search.js";
import { mountToast, shareLink } from "./ui/share.js";
import { buildSearch, parseView } from "./ui/url-state.js";
import { centerFor, isClear } from "./ui/viewport.js";
import { volcanoDetail } from "./ui/volcano-detail.js";
import { weatherTitle } from "./utils/geo.js";
import { locate } from "./utils/locate.js";

// The map is about the Philippines only: the USGS box around the country is
// the widest view, and panning stops at its edges.
const PH_BOUNDS = L.latLngBounds([4, 116], [22, 128]);
const QUAKE_ZOOM = 7;
const QUAKE_ZOOM_PHONE = 6;
const PLACE_ZOOM = 9;

const ATTRIBUTION = [
  'Earthquakes <a href="https://earthquake.usgs.gov/">USGS</a>',
  'weather <a href="https://open-meteo.com/">Open-Meteo</a>',
  'volcanoes <a href="https://eonet.gsfc.nasa.gov/">NASA</a>',
  'map &copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
].join(", ");

/* ---------- map ---------- */

// Quarter zoom steps let the country fill whatever space the panel leaves.
const map = L.map("map", {
  maxZoom: 13,
  zoomSnap: 0.25,
  maxBoundsViscosity: 1,
  zoomControl: false,
});

// CARTO began watermarking keyless basemap tiles with "API KEY REQUIRED"
// (verified 2026-11-27), so the dark basemap is Esri's keyless Dark Gray Canvas.
L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
  // Level 5 tiles have PHILIPPINES printed across the Visayas; scale level 6 down.
  { attribution: ATTRIBUTION, maxZoom: 16, minNativeZoom: 6 },
).addTo(map);

/* ---------- framing ---------- */

const sheetMedia = window.matchMedia(SHEET_QUERY);
const panelEl = document.getElementById("panel");
const panelHead = document.getElementById("panel-head");
const playbars = [...document.querySelectorAll(".playbar")]; // at most one is showing
const CREDITS_HEIGHT = 56; // two attribution lines above the collapsed sheet
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const playbarHeight = () => playbars.reduce((sum, bar) => sum + bar.offsetHeight, 0);

/** Pixels the panel covers; on phones that depends on the sheet being open. */
function insets({ sheetOpen = false } = {}) {
  if (sheetMedia.matches) {
    const closed = panelHead.offsetHeight + CREDITS_HEIGHT + playbarHeight();
    return { left: 0, bottom: sheetOpen ? panelEl.offsetHeight : closed };
  }
  return { left: panelEl.offsetLeft + panelEl.offsetWidth, bottom: 0 };
}

let atHome = false;

/** Fit the country beside (or above) the panel and make that the widest view. */
function frameCountry({ move = true } = {}) {
  const covered = insets();
  map.setMaxBounds(null);
  map.setMinZoom(0); // getBoundsZoom never goes below the current minimum
  const zoom = map.getBoundsZoom(PH_BOUNDS, false, L.point(covered.left, covered.bottom));
  const middle = map
    .project(PH_BOUNDS.getSouthWest(), zoom)
    .add(map.project(PH_BOUNDS.getNorthEast(), zoom))
    .divideBy(2);
  const center = L.point(centerFor(middle, covered));

  if (move) map.setView(map.unproject(center, zoom), zoom, { animate: false });
  map.setMinZoom(zoom);

  // Panning stops where the home view ends, plus room at the bottom on phones
  // so a southern point can still be lifted clear of the open sheet.
  const half = map.getSize().divideBy(2);
  const spare = insets({ sheetOpen: true }).bottom - covered.bottom;
  map.setMaxBounds(
    L.latLngBounds(
      map.unproject(center.subtract(half), zoom),
      map.unproject(center.add(half).add([0, spare]), zoom),
    ),
  );
  if (move) atHome = true;
}

/** Bring a point into the free area, zooming in to `minZoom` if asked. */
function reveal(lat, lon, { minZoom = 0 } = {}) {
  const covered = insets({ sheetOpen: true });
  const zoom = Math.max(map.getZoom(), minZoom);
  const point = map.latLngToContainerPoint([lat, lon]);
  if (zoom === map.getZoom() && isClear(point, map.getSize(), covered)) return;
  const center = map.unproject(L.point(centerFor(map.project([lat, lon], zoom), covered)), zoom);
  if (reducedMotion.matches) map.setView(center, zoom, { animate: false });
  // Leaflet's flyTo leaves labels and tiles behind when the zoom is unchanged
  // and frames drop, because it only repositions them on a zoom event.
  else if (zoom === map.getZoom()) map.panTo(center, { duration: 0.5 });
  else map.flyTo(center, zoom, { duration: 0.6 });
}

frameCountry();
map.on("movestart", () => (atHome = false));
map.on("resize", () => frameCountry({ move: atHome }));

mountLandMask(map, philippinesGeo);
mountLabels(map, philippinesGeo);
const shakeMap = mountShakeMap(map);

/* ---------- map controls ---------- */

map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>');
L.control.zoom({ position: "topright" }).addTo(map);

const HomeControl = L.Control.extend({
  onAdd() {
    const bar = L.DomUtil.create("div", "leaflet-bar home-control");
    const button = L.DomUtil.create("a", "", bar);
    button.href = "#";
    button.role = "button";
    button.title = "Show the whole country";
    button.setAttribute("aria-label", button.title);
    button.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" /></svg>';
    L.DomEvent.disableClickPropagation(bar);
    L.DomEvent.on(button, "click", (event) => {
      L.DomEvent.preventDefault(event);
      frameCountry();
    });
    return bar;
  },
});
new HomeControl({ position: "topright" }).addTo(map);

// The map controls move existing elements into Leaflet's corners.
const elementControl = (id, position) => {
  const element = document.getElementById(id);
  L.DomEvent.disableClickPropagation(element);
  return new (L.Control.extend({ onAdd: () => element }))({ position }).addTo(map);
};
elementControl("radar-toggle", "topright");

const scale = L.control.scale({ position: "bottomright", imperial: false }).addTo(map);
const legend = elementControl("legend", "bottomright");

// Phones move them over the empty western sea, clear of Mindanao's quakes.
function placeControls() {
  const isSheet = sheetMedia.matches;
  for (const control of [map.attributionControl, scale]) {
    control.setPosition(isSheet ? "bottomleft" : "bottomright");
  }
  legend.setPosition(isSheet ? "topleft" : "bottomright");
}
placeControls();
sheetMedia.addEventListener("change", placeControls);

/* ---------- rain radar ---------- */

let fittedHeight = 0;

/** On phones the bar takes space from the map, so refit the country to it. */
function fitPlaybar() {
  const height = playbarHeight();
  if (height === fittedHeight) return;
  fittedHeight = height;
  document.documentElement.style.setProperty("--playbar", `${height}px`);
  if (sheetMedia.matches) frameCountry({ move: atHome });
}

const radarToggle = document.getElementById("radar-toggle");
const renderRadarBar = mountRadarBar({
  onTogglePlay: () => radar.togglePlay(),
  onSeek: (index) => radar.seek(index),
  onRetry: () => radar.retry(),
});
const radar = mountRadar(map, {
  onChange: (snapshot) => {
    renderRadarBar(snapshot);
    if (radarToggle.ariaPressed !== String(snapshot.on)) {
      radarToggle.ariaPressed = String(snapshot.on);
      syncAddress();
    }
    fitPlaybar();
  },
});
radarToggle.addEventListener("click", () => {
  replay.close(); // one playback at a time
  radar.setOn(!radar.isOn());
});

/* ---------- state ---------- */

const linked = parseView(location.search);
const state = {
  status: "idle",
  quakes: [],
  fetchedAt: null,
  windowDays: linked.days,
};
let requestId = 0;
let minMag = 0;
let visitor = null; // { lat, lon } once shared; never stored, never in a link

/* ---------- address and history ---------- */

const LIST = { quake: null, volcano: null, at: null, near: false };
const APP_TITLE = document.title;
let view = LIST;
let restoring = false; // true while applying an address, so it is not rewritten
let navigation = 0; // counts view changes, to drop answers that arrive too late

/** Put the current view in the address, as a new history entry or in place. */
function syncAddress({ push = false } = {}) {
  if (restoring) return;
  const search = buildSearch(
    { days: state.windowDays, mag: minMag, radar: radar.isOn(), quake: view.quake, volcano: view.volcano, at: view.at },
    location.search,
  );
  const same = search === location.search && view.near === Boolean(history.state?.near);
  if (push && same) return;
  history[push ? "pushState" : "replaceState"]({ near: view.near }, "", location.pathname + search + location.hash);
}

/** Record what is open. "Near you" is only a flag: its position stays out. */
function setView(next, title, { push = true } = {}) {
  navigation += 1;
  view = { ...LIST, ...next };
  document.title = title ? `${title} · PH Live Map` : APP_TITLE;
  syncAddress({ push });
}

/* ---------- panel and layers ---------- */

const panel = mountPanel({
  onRefresh: () => refresh({ force: true }),
  onToggleQuakes: (visible) => earthquakes.setVisible(visible),
  onToggleVolcanoes: (visible) => volcanoes.setVisible(visible),
  onToggleWeather: (enabled) => weather.setEnabled(enabled),
  onFilter: (min) => {
    minMag = min;
    earthquakes.setFilter(min);
    replay.setQuakes(filterQuakes(state.quakes, min));
    syncAddress();
  },
  onWindow: (windowDays) => {
    replay.close();
    refresh({ windowDays });
  },
  onReplay: (quakes) => replay.start(quakes, state.windowDays),
  onSelectQuake: openQuake,
  onCloseDetail: () => {
    clearSelection();
    setView(LIST);
  },
});

const earthquakes = mountEarthquakes(map, { onSelect: openQuake });
const replay = mountReplay({
  onTime: (time) => earthquakes.replayAt(time),
  onOpen: () => {
    radar.setOn(false);
    fitPlaybar();
  },
  onClose: fitPlaybar,
});
const weather = mountWeather(map, {
  onOpen: (detail) => {
    clearSelection({ keepPin: true });
    panel.openDetail(detail);
  },
});

const volcanoStatus = document.getElementById("volcano-status");
const volcanoes = mountVolcanoes(map, {
  onSelect: (volcano) => showVolcano(volcano),
  onChange: ({ status, count }) => {
    volcanoStatus.textContent = status === "error" ? "couldn't load" : count ? `${count} listed` : "none listed";
    document.getElementById("legend-volcano").hidden = !count;
  },
});

/** Take the last detail's marks off the map before drawing the next one's. */
function clearSelection({ keepPin = false } = {}) {
  replay.pause();
  if (!keepPin) weather.clear();
  shakeMap.clear();
  earthquakes.select(null);
  volcanoes.select(null);
}

const quakeZoom = () => (sheetMedia.matches ? QUAKE_ZOOM_PHONE : QUAKE_ZOOM);

function showQuake(quake, options) {
  clearSelection();
  earthquakes.select(quake);
  const detail = quakeDetail(quake, { onOverlay: showShaking, visitor });
  panel.openDetail({ ...detail, returnTo: quake.id });
  setView({ quake: quake.id }, detail.title, options);
  reveal(quake.lat, quake.lon, { minZoom: quakeZoom() });
}

function showVolcano(volcano, options) {
  clearSelection();
  volcanoes.select(volcano.id);
  panel.openDetail(volcanoDetail(volcano));
  setView({ volcano: volcano.id }, volcano.name, options);
  reveal(volcano.lat, volcano.lon, { minZoom: quakeZoom() });
}

const findQuake = (id) => state.quakes.find((quake) => quake.id === id);

function openQuake(id) {
  const quake = findQuake(id);
  if (quake) showQuake(quake);
}

/**
 * Open something the address names by id. `find` looks in what is loaded;
 * `lookup` waits for or fetches the rest, and resolves to nothing when the
 * thing does not exist.
 */
async function openLinked(target, { what, missing, find, lookup, show }) {
  const turn = ++navigation;
  view = { ...LIST, ...target }; // keep it in the address meanwhile
  try {
    let found = find();
    if (!found) {
      search.announce(`Opening the linked ${what}…`, { visible: true });
      found = await lookup();
    }
    if (turn !== navigation) return;
    search.announce("");
    if (found) {
      show(found, { push: false });
      return;
    }
    search.announce(missing, { visible: true });
  } catch {
    if (turn !== navigation) return;
    search.announce(`Couldn't open the linked ${what}. Check your connection and reload.`, { visible: true });
    return; // keep the id in the address so a reload can try again
  }
  setView(LIST, null, { push: false });
}

/** `loading` is the list on its way; older quakes are then fetched by id. */
const openLinkedQuake = (id, loading) =>
  openLinked(
    { quake: id },
    {
      what: "earthquake",
      missing: "The linked earthquake isn't in the USGS catalog for this area.",
      find: () => findQuake(id),
      lookup: async () => {
        await loading;
        return findQuake(id) ?? loadQuake(id);
      },
      show: showQuake,
    },
  );

const openLinkedVolcano = (id) =>
  openLinked(
    { volcano: id },
    {
      what: "volcano",
      missing: "NASA no longer lists the linked volcano as active.",
      find: () => volcanoes.find(id),
      lookup: async () => {
        await volcanoes.load();
        if (volcanoes.failed()) throw new Error("EONET unavailable");
        return volcanoes.find(id);
      },
      show: showVolcano,
    },
  );

// Shaking and rain both run from yellow to red, so never show them together.
function showShaking(overlay) {
  radar.setOn(false);
  shakeMap.show(overlay);
}

/** Weather at a point. `name` is for places the visitor picked by name. */
function openPlace({ lat, lon }, { name = weatherTitle({ lat, lon }, CITIES), minZoom, push } = {}) {
  weather.show(lat, lon, { name });
  setView({ at: { lat, lon } }, name, { push });
  reveal(lat, lon, { minZoom });
}

// Weather only on a deliberate map click, never on hover. Quake circles stop
// their own clicks from reaching the map.
map.on("click", ({ latlng }) => {
  if (weather.isEnabled()) openPlace({ lat: latlng.lat, lon: latlng.lng });
});

/* ---------- near me ---------- */

const locateButton = document.getElementById("locate");

function showNearYou(options) {
  const { quakes, windowDays, fetchedAt } = state;
  weather.show(visitor.lat, visitor.lon, {
    name: "Near you",
    intro: nearYouSection(visitor, { quakes, windowDays, loaded: fetchedAt != null }, openQuake),
  });
  setView({ near: true }, "Near you", options);
  reveal(visitor.lat, visitor.lon, { minZoom: PLACE_ZOOM });
}

locateButton.addEventListener("click", async () => {
  if (locateButton.ariaBusy === "true") return;
  locateButton.ariaBusy = "true";
  search.announce("Finding your location…");
  const turn = navigation;
  try {
    visitor = await locate();
    search.announce("");
    // They opened something else while waiting: leave them there.
    if (turn === navigation) showNearYou();
  } catch (error) {
    search.announce(error.message, { visible: true });
  } finally {
    locateButton.ariaBusy = "false";
  }
});

// The keyboard path to the same weather detail.
const search = mountSearch({
  onSelect: (place) => openPlace(place, { name: place.name, minZoom: PLACE_ZOOM }),
});

/* ---------- sharing ---------- */

const toast = mountToast(document.getElementById("toast"));

document.getElementById("share").addEventListener("click", async () => {
  const result = await shareLink({ title: document.title, url: location.href });
  const without = view.near ? " Your location is not in it." : "";
  if (result === "copied") toast(`Link copied.${without}`);
  else if (result === "shared" && without) toast(`Link shared.${without}`);
  else if (result === "failed") toast("Couldn't copy the link. Copy it from the address bar.");
});

/* ---------- loading ---------- */

/**
 * Load earthquakes. A newer call replaces one still in flight, so changing the
 * window mid-request is never lost. On failure the last good data stays, along
 * with the window it belongs to.
 */
async function refresh({ force = false, windowDays = state.windowDays } = {}) {
  const id = ++requestId;
  panel.update({ ...state, status: "loading", windowDays });
  state.status = "loading";

  try {
    const { quakes, fetchedAt } = await loadEarthquakes({ force, windowDays });
    if (id !== requestId) return;
    const first = state.fetchedAt == null;
    Object.assign(state, { quakes, fetchedAt, windowDays, status: quakes.length ? "ready" : "empty" });
    earthquakes.setQuakes(quakes, windowDays);
    replay.setQuakes(filterQuakes(quakes, minMag));
    panel.update(state);
    syncAddress();
    // The sheet header grows once it has a latest quake to show.
    if (first && atHome) frameCountry();
  } catch {
    if (id !== requestId) return;
    if (state.fetchedAt == null) state.windowDays = windowDays;
    state.status = "error";
    panel.update(state);
    syncAddress();
  }
}

/**
 * Make the app match an address: on load, and on Back and Forward. Returns
 * nothing to wait for; anything slow finishes on its own.
 */
function restore(target, { near = false, loading = null } = {}) {
  navigation += 1;
  restoring = true;
  view = LIST;
  document.title = APP_TITLE;
  panel.setFilter(target.mag);
  radar.setOn(target.radar);
  if (target.days !== state.windowDays || target.radar) replay.close();
  const list = target.days === state.windowDays ? loading : refresh({ windowDays: target.days });
  if (target.at) openPlace(target.at, { minZoom: PLACE_ZOOM });
  else if (near && visitor) showNearYou();
  else if (!target.quake && !target.volcano) panel.closeDetail();
  restoring = false;
  if (target.quake) openLinkedQuake(target.quake, list);
  if (target.volcano) openLinkedVolcano(target.volcano);
}

restore(linked, { loading: refresh() });
syncAddress(); // drops anything in the address that could not be used
window.addEventListener("popstate", (event) => restore(parseView(location.search), { near: event.state?.near }));

/* ---------- freshness ---------- */

// While the tab is visible, pick up new quakes once data passes five
// minutes. A hidden tab costs nothing; coming back checks immediately.
mountFreshness({
  getFetchedAt: () => state.fetchedAt,
  canRefresh: () => state.status !== "loading",
  refresh: () => refresh(),
}).start();
