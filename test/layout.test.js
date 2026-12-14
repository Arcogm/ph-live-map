import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CITIES, visibleCities } from "../src/data/cities.js";
import { buildMaskRings, isMasked, tileHasLand } from "../src/layers/philippines-geo.js";
import { withinWindow } from "../src/layers/quake-data.js";
import { placeParts, quakeOpacity } from "../src/ui/format.js";
import { summaryLine } from "../src/ui/panel-state.js";
import { settleSheet } from "../src/ui/sheet.js";
import { centerFor, isClear } from "../src/ui/viewport.js";

const DAY = 86_400_000;
const geo = JSON.parse(readFileSync(new URL("../src/data/philippines.geo.json", import.meta.url), "utf8"));

test("placeParts leads with the town and keeps the offset", () => {
  assert.deepEqual(placeParts("21 km ENE of Bagacay, Philippines"), { name: "Bagacay", offset: "21 km ENE" });
  assert.deepEqual(placeParts("120 km SSE of Sarangani, Philippines"), { name: "Sarangani", offset: "120 km SSE" });
});

test("placeParts leaves other wording alone and keeps foreign countries", () => {
  assert.deepEqual(placeParts("Mindanao, Philippines"), { name: "Mindanao", offset: null });
  assert.deepEqual(placeParts("Philippine Islands region"), { name: "Philippine Islands region", offset: null });
  assert.deepEqual(placeParts("95 km N of Manado, Indonesia"), { name: "Manado, Indonesia", offset: "95 km N" });
});

test("summaryLine names the count and the strongest quake", () => {
  assert.equal(summaryLine({ shown: [{ mag: 4.6 }, { mag: 4.9 }], total: 2 }), "2 earthquakes, strongest M 4.9");
  assert.equal(summaryLine({ shown: [{ mag: 4.6 }], total: 1 }), "1 earthquake, M 4.6");
});

test("summaryLine says when the filter hides some", () => {
  assert.equal(summaryLine({ shown: [{ mag: 6.6 }], total: 5 }), "1 of 5 earthquakes, M 6.6");
  assert.equal(summaryLine({ shown: [], total: 5 }), "0 of 5 earthquakes");
});

test("summaryLine does not invent a strongest magnitude", () => {
  assert.equal(summaryLine({ shown: [{ mag: null }, { mag: null }], total: 2 }), "2 earthquakes");
});

test("quakeOpacity fades from new to old inside the window", () => {
  const now = 100 * DAY;
  assert.equal(quakeOpacity(now, 7, now), 0.95);
  assert.equal(quakeOpacity(now - 7 * DAY, 7, now), 0.4);
  assert.equal(quakeOpacity(now - 90 * DAY, 7, now), 0.4);
  const mid = quakeOpacity(now - 3.5 * DAY, 7, now);
  assert.ok(mid > 0.4 && mid < 0.95);
  assert.equal(quakeOpacity(null, 7, now), 0.4);
});

test("withinWindow trims the extra hours a day-granular query returns", () => {
  const now = 100 * DAY;
  const list = [{ id: "new", time: now - DAY / 2 }, { id: "old", time: now - 1.5 * DAY }, { id: "untimed", time: null }];
  assert.deepEqual(withinWindow(list, 1, now).map((q) => q.id), ["new", "untimed"]);
});

test("city labels sit on Philippine ground and grow with zoom", () => {
  const rings = buildMaskRings(geo);
  // Coastal city centres may miss a simplified outline, so test the neighbourhood.
  const near = [-0.15, 0, 0.15];
  for (const city of CITIES) {
    const onLand = near.some((dy) => near.some((dx) => !isMasked(rings, [city.lon + dx, city.lat + dy])));
    assert.ok(onLand, city.name);
  }
  const far = visibleCities(5.5);
  assert.ok(far.some((c) => c.name === "Manila"));
  assert.ok(visibleCities(8).length > far.length);
  assert.deepEqual(visibleCities(10), []);
});

test("tileHasLand keeps Philippine tiles and drops foreign ones and open sea", () => {
  const rings = buildMaskRings(geo);
  const box = (west, south) => ({ west, south, east: west + 0.35, north: south + 0.35 });
  assert.equal(tileHasLand(rings, box(120.9, 14.5)), true, "Manila");
  assert.equal(tileHasLand(rings, box(125.0, 7.6)), true, "inland Mindanao");
  assert.equal(tileHasLand(rings, box(116.5, 5.8)), false, "Sabah");
  assert.equal(tileHasLand(rings, box(127.5, 15)), false, "Philippine Sea");
});

test("settleSheet follows a flick, else the nearer edge", () => {
  assert.equal(settleSheet({ open: false, dy: -40, travel: 400, velocity: -0.8 }), true);
  assert.equal(settleSheet({ open: true, dy: 40, travel: 400, velocity: 0.8 }), false);
  assert.equal(settleSheet({ open: false, dy: -60, travel: 400, velocity: 0 }), false);
  assert.equal(settleSheet({ open: false, dy: -260, travel: 400, velocity: 0 }), true);
  assert.equal(settleSheet({ open: true, dy: 260, travel: 400, velocity: 0 }), false);
});

test("centerFor puts a point in the middle of the area the panel leaves free", () => {
  // 1440 wide with 360 covered: the free middle is x=900, 180 right of center.
  assert.deepEqual(centerFor({ x: 1000, y: 500 }, { left: 360, bottom: 0 }), { x: 820, y: 500 });
  assert.deepEqual(centerFor({ x: 100, y: 500 }, { left: 0, bottom: 400 }), { x: 100, y: 700 });
});

test("isClear is false under the panel, under the sheet, and at the edges", () => {
  const size = { x: 1440, y: 900 };
  assert.equal(isClear({ x: 900, y: 450 }, size, { left: 360, bottom: 0 }), true);
  assert.equal(isClear({ x: 300, y: 450 }, size, { left: 360, bottom: 0 }), false);
  assert.equal(isClear({ x: 900, y: 450 }, size, { left: 0, bottom: 500 }), false);
  assert.equal(isClear({ x: 1430, y: 450 }, size, { left: 0, bottom: 0 }), false);
});
