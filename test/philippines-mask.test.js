import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { MASK_COLOR, buildMaskRings, isMasked } from "../src/layers/philippines-geo.js";

const philippinesGeo = JSON.parse(
  readFileSync(new URL("../src/data/philippines.geo.json", import.meta.url), "utf8"),
);

const RINGS = buildMaskRings(philippinesGeo);

// [lon, lat]
const IN_COUNTRY = [
  ["Manila", 120.9842, 14.5995],
  ["Baguio", 120.596, 16.4023],
  ["Cebu City", 123.8854, 10.3157],
  ["Davao", 125.6128, 7.1907],
  ["Tacloban", 125.0, 11.244],
  ["Zamboanga", 122.079, 6.9214],
  ["Palawan", 118.6, 9.8],
];

const OUTSIDE = [
  ["Taipei", 121.5654, 25.033],
  ["Ho Chi Minh City", 106.6297, 10.8231],
  ["Bandar Seri Begawan", 114.9422, 4.9031],
  ["Manado", 124.8421, 1.4748],
  ["Hanoi", 105.8342, 21.0278],
  ["Palau", 134.5825, 7.515],
];

test("the Philippines file is a usable multipolygon", () => {
  assert.equal(philippinesGeo.geometry.type, "MultiPolygon");
  assert.ok(philippinesGeo.geometry.coordinates.length > 50, "keeps the island chain");
  assert.ok(RINGS.length > philippinesGeo.geometry.coordinates.length, "adds the cut-out ring");
});

test("the mask covers everything except the Philippines", () => {
  for (const [name, lon, lat] of OUTSIDE) {
    assert.ok(isMasked(RINGS, [lon, lat]), `${name} should be hidden`);
  }
  for (const [name, lon, lat] of IN_COUNTRY) {
    assert.ok(!isMasked(RINGS, [lon, lat]), `${name} should stay visible`);
  }
});

test("the mask hides the sea around the islands", () => {
  // The Sulu and Celebes seas, and the ocean east of Luzon.
  assert.ok(isMasked(RINGS, [121.0, 4.2]));
  assert.ok(isMasked(RINGS, [127.6, 12.0]));
  assert.ok(isMasked(RINGS, [119.0, 14.0]));
});

test("the mask paints in the app's background color", () => {
  assert.equal(MASK_COLOR, "#0b0f14");
  assert.equal(philippinesGeo.properties.name, "Philippines");
});
