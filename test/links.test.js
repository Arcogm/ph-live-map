import { test } from "node:test";
import assert from "node:assert/strict";

import { buildSearch, parseView } from "../src/ui/url-state.js";
import { inCoverage, weatherTitle } from "../src/utils/geo.js";

const defaults = { days: 7, mag: 0, radar: false, quake: null, volcano: null, at: null };

test("a plain address means the default view, and the reverse", () => {
  assert.deepEqual(parseView(""), defaults);
  assert.equal(buildSearch(defaults), "");
});

test("a view survives the round trip", () => {
  const quake = { days: 30, mag: 4.5, radar: true, quake: "us7000tyek", volcano: null, at: null };
  assert.equal(buildSearch(quake), "?days=30&mag=4.5&radar=1&quake=us7000tyek");
  assert.deepEqual(parseView(buildSearch(quake)), quake);

  const place = { ...defaults, at: { lat: 10.32, lon: 123.89 } };
  assert.equal(buildSearch(place), "?at=10.32,123.89");
  assert.deepEqual(parseView(buildSearch(place)), place);
});

test("bad values fall back instead of breaking the page", () => {
  assert.deepEqual(parseView("?days=999&mag=3&radar=maybe&quake=<script>&at=abc"), defaults);
  assert.deepEqual(parseView("?at=91,200"), defaults);
  assert.deepEqual(parseView("?at=1.35,103.82"), defaults, "outside the map");
  assert.deepEqual(parseView("?at=,"), defaults);
  assert.deepEqual(parseView(`?quake=${"a".repeat(200)}`), defaults);
});

test("a quake wins when a link names both", () => {
  assert.deepEqual(parseView("?quake=us1234&at=10.32,123.89"), { ...defaults, quake: "us1234" });
});

test("coordinates are rounded to about a kilometre", () => {
  assert.equal(buildSearch({ ...defaults, at: { lat: 10.315699, lon: 123.885437 } }), "?at=10.32,123.89");
});

test("other people's parameters are kept, ours are replaced", () => {
  assert.equal(buildSearch({ ...defaults, days: 1 }, "?utm_source=cv&days=30&quake=us1"), "?utm_source=cv&days=1");
});

test("weatherTitle names a city only when it is close", () => {
  const cities = [{ name: "Cebu", lat: 10.32, lon: 123.89 }];
  assert.equal(weatherTitle({ lat: 10.35, lon: 123.8 }, cities), "Weather near Cebu");
  assert.equal(weatherTitle({ lat: 12, lon: 125 }, cities), "Weather here");
});

test("inCoverage matches the earthquake feed's box", () => {
  assert.equal(inCoverage({ lat: 14.6, lon: 121 }), true);
  assert.equal(inCoverage({ lat: 35.7, lon: 139.7 }), false);
  assert.equal(inCoverage({ lat: Number.NaN, lon: 121 }), false);
});
