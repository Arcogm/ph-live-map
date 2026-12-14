import { test } from "node:test";
import assert from "node:assert/strict";

import { startLabel, toVolcanoes } from "../src/layers/volcano-data.js";
import { buildSearch, parseView } from "../src/ui/url-state.js";

const event = (overrides = {}) => ({
  id: "EONET_17165",
  title: "Mayon Volcano, Philippines",
  closed: null,
  sources: [
    { id: "EO", url: "https://science.nasa.gov/x" },
    { id: "SIVolcano", url: "https://volcano.si.edu/volcano.cfm?vn=273030" },
  ],
  geometry: [{ date: "2026-01-07T00:00:00Z", type: "Point", coordinates: [123.685, 13.257] }],
  ...overrides,
});

test("toVolcanoes keeps what the map and detail need", () => {
  assert.deepEqual(toVolcanoes({ events: [event()] }), [
    {
      id: "EONET_17165",
      name: "Mayon Volcano",
      lat: 13.257,
      lon: 123.685,
      since: Date.UTC(2026, 0, 7),
      reportUrl: "https://volcano.si.edu/volcano.cfm?vn=273030",
    },
  ]);
});

test("toVolcanoes drops closed, foreign, and unplaceable events", () => {
  const list = [
    event({ closed: "2026-02-01T00:00:00Z" }),
    event({ title: "Awu Volcano, Indonesia" }),
    event({ geometry: [] }),
    event({ geometry: [{ date: "x", type: "Point", coordinates: [10, 10] }] }),
  ];
  assert.deepEqual(toVolcanoes({ events: list }), []);
});

test("toVolcanoes copes with NASA's misspelling and an odd report link", () => {
  const [volcano] = toVolcanoes({
    events: [event({ title: "Bulusan Volcano, Philipines", sources: [{ id: "SIVolcano", url: "http://evil.example/" }] })],
  });
  assert.equal(volcano.name, "Bulusan Volcano");
  assert.equal(volcano.reportUrl, null);
});

test("toVolcanoes rejects a response without events rather than reporting none", () => {
  assert.throws(() => toVolcanoes({}), /EONET/);
});

test("startLabel is a calendar date, or null", () => {
  assert.equal(startLabel(Date.UTC(2026, 0, 7)), "7 January 2026");
  assert.equal(startLabel(null), null);
});

test("a volcano link survives the round trip, and a quake outranks it", () => {
  const view = { days: 7, mag: 0, radar: false, quake: null, volcano: "EONET_17165", at: null };
  assert.equal(buildSearch(view), "?volcano=EONET_17165");
  assert.deepEqual(parseView("?volcano=EONET_17165"), view);
  assert.equal(parseView("?volcano=../x").volcano, null);
  assert.equal(parseView("?quake=us1234&volcano=EONET_1").volcano, null);
  assert.equal(parseView("?volcano=EONET_1&at=10.32,123.89").at, null);
});
