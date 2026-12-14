import L from "leaflet";

import { mountFreshness } from "../ui/freshness.js";
import { coverageUrl, frameUrl, keepPlace, loadFrames, nextIndex } from "./radar-data.js";

const FRAME_MS = 500;
const NEWEST_MS = 1500;
const WAIT_MS = 150; // re-check while the next frame is still downloading

// One fixed grid: zoom-5 radar tiles at 512 px, stretched to the map's zoom.
// Four tiles cover the country, which keeps a full playback near 52 requests;
// RainViewer allows 100 a minute.
const GRID = {
  pane: "radar",
  tileSize: 512,
  zoomOffset: -1,
  minNativeZoom: 6,
  maxNativeZoom: 6,
  bounds: [
    [4.1, 116.1],
    [21.8, 127.9],
  ],
};

// The grid's four tiles (zoom 5, columns 26-27, rows 14-15) end here.
const GRID_EDGE = { west: 112.5, east: 135, south: 0, north: 21.943 };
const BEYOND = [
  [-35, 40],
  [60, 40],
  [60, 205],
  [-35, 205],
];

/** Everything except the tile grid, less `inset` degrees on its west side. */
function beyondGrid(inset, fillOpacity) {
  const { west, east, south, north } = GRID_EDGE;
  const hole = [
    [south, west + inset],
    [north, west + inset],
    [north, east],
    [south, east],
  ];
  return L.polygon([BEYOND, hole], {
    pane: "radar-coverage",
    stroke: false,
    fillColor: "#000",
    fillOpacity,
    interactive: false,
  });
}

/**
 * Shade what no radar reaches, including everything past the tile grid. Real
 * coverage continues west toward Vietnam, so that side fades instead of ending
 * in a line. The pane is translucent as a whole, so overlaps never darken.
 */
function coverageLayer(frame) {
  return L.layerGroup([
    L.tileLayer(coverageUrl(frame), {
      ...GRID,
      pane: "radar-coverage",
      attribution: 'rain radar <a href="https://www.rainviewer.com/">RainViewer</a>',
    }),
    beyondGrid(0, 1),
    ...Array.from({ length: 10 }, (_, step) => beyondGrid((step + 1) * 0.35, 0.2)),
  ]);
}

/**
 * Rain radar over the map. Owns the frames and playback; `onChange` gets a
 * plain snapshot for the controls whenever something they show has changed.
 */
export function mountRadar(map, { onChange } = {}) {
  const pane = map.createPane("radar");
  pane.style.zIndex = "355"; // above the land mask, below labels and quakes
  pane.style.pointerEvents = "none";
  const coveragePane = map.createPane("radar-coverage");
  coveragePane.style.zIndex = "354";
  coveragePane.style.opacity = "0.35";
  coveragePane.style.pointerEvents = "none";

  let on = false;
  let status = "off"; // off | loading | ready | error
  let frames = [];
  let index = 0;
  let playing = false;
  let timer = null;
  let fetchedAt = null;
  let requestId = 0;
  let coverage = null;
  const layers = new Map(); // frame.base -> { layer, state: loading | ready | failed }

  const current = () => layers.get(frames[index]?.base);

  function emit() {
    onChange?.({
      on,
      status,
      playing,
      index,
      count: frames.length,
      frame: frames[index] ?? null,
      frameState: current()?.state ?? "loading",
    });
  }

  function layerFor(frame) {
    let entry = layers.get(frame.base);
    if (entry) return entry;
    const layer = L.tileLayer(frameUrl(frame), { ...GRID, opacity: 0 });
    entry = { layer, state: "loading" };
    layers.set(frame.base, entry);
    layer.on("loading", () => (entry.state = "loading"));
    layer.on("tileerror", () => (entry.failed = true));
    layer.on("load", () => {
      entry.state = entry.failed ? "failed" : "ready";
      if (entry === current()) emit();
    });
    layer.addTo(map);
    return entry;
  }

  function drop(base) {
    layers.get(base)?.layer.remove();
    layers.delete(base);
  }

  function show(next) {
    index = next;
    const entry = layerFor(frames[index]);
    for (const other of layers.values()) other.layer.setOpacity(other === entry ? 0.8 : 0);
    emit();
  }

  function pause() {
    clearTimeout(timer);
    playing = false;
  }

  function tick() {
    const waiting = current()?.state === "loading";
    const hold = waiting ? WAIT_MS : index === frames.length - 1 ? NEWEST_MS : FRAME_MS;
    timer = setTimeout(() => {
      if (current()?.state !== "loading") show(nextIndex(index, frames.length));
      tick();
    }, hold);
  }

  async function load() {
    const id = ++requestId;
    if (!frames.length) {
      status = "loading";
      emit();
    }
    try {
      const next = await loadFrames();
      if (id !== requestId) return;
      const place = keepPlace(frames, index, next);
      const kept = new Set(next.map((frame) => frame.base));
      // Failed frames are dropped too, so a refresh tries them again.
      for (const [base, entry] of [...layers]) if (!kept.has(base) || entry.state === "failed") drop(base);
      frames = next;
      fetchedAt = Date.now();
      status = "ready";
      coverage ??= coverageLayer(frames[0]).addTo(map);
      if (playing) for (const frame of frames) layerFor(frame);
      show(place);
    } catch {
      if (id !== requestId) return;
      fetchedAt = Date.now(); // wait a full interval before trying again
      if (frames.length) {
        show(index); // recreates a layer that retry() dropped
        return;
      }
      status = "error";
      emit();
    }
  }

  const freshness = mountFreshness({ getFetchedAt: () => fetchedAt, refresh: load });

  return {
    isOn: () => on,

    setOn(next) {
      if (next === on) return;
      on = next;
      if (on) {
        load();
        fetchedAt = Date.now(); // the first load is this one
        freshness.start();
        return;
      }
      requestId += 1;
      freshness.stop();
      pause();
      for (const base of [...layers.keys()]) drop(base);
      coverage?.remove();
      coverage = null;
      frames = [];
      index = 0;
      status = "off";
      emit();
    },

    retry() {
      for (const [base, entry] of [...layers]) if (entry.state === "failed") drop(base);
      load();
    },

    /** Jump to a frame; scrubbing takes over from playback. */
    seek(next) {
      pause();
      show(next);
    },

    togglePlay() {
      if (playing) pause();
      else {
        playing = true;
        for (const frame of frames) layerFor(frame);
        // Starting from the newest frame means "show me the last two hours".
        if (index === frames.length - 1) index = 0;
        show(index);
        tick();
      }
      emit();
    },
  };
}
