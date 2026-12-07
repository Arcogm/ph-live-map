import { test } from "node:test";
import assert from "node:assert/strict";

import {
  WINDOWS,
  countSummary,
  emptyMessage,
  filterQuakes,
  normalizeWindow,
  panelStatusCopy,
  quakeBadges,
  quakeRowCopy,
  windowLabel,
} from "../src/ui/panel-state.js";

const quake = (id, mag, extra = {}) => ({
  id,
  mag,
  place: `Place ${id}`,
  time: 1,
  lat: 0,
  lon: 0,
  depthKm: 1,
  url: null,
  alert: null,
  tsunami: false,
  ...extra,
});

test("filterQuakes drops quakes below the threshold", () => {
  const list = [quake("a", 3.1), quake("b", 4.5), quake("c", 5.6), quake("d", null)];
  assert.deepEqual(filterQuakes(list, 4.5).map((q) => q.id), ["b", "c"]);
  assert.deepEqual(filterQuakes(list, 5.5).map((q) => q.id), ["c"]);
  assert.deepEqual(filterQuakes(list, 0).map((q) => q.id), ["a", "b", "c", "d"]);
});

test("unknown magnitudes survive only under All", () => {
  const list = [quake("x", null)];
  assert.equal(filterQuakes(list, 0).length, 1);
  assert.equal(filterQuakes(list, 4.5).length, 0);
});

test("empty messages name the exact state and the window", () => {
  const list = [quake("a", 3.1)];
  assert.equal(emptyMessage({ status: "empty", filter: 0, hasQuakes: [] }), "No earthquakes in the last 7 days.");
  assert.equal(
    emptyMessage({ status: "empty", filter: 0, hasQuakes: [], windowDays: 1 }),
    "No earthquakes in the last 24 hours.",
  );
  assert.equal(emptyMessage({ status: "ready", filter: 5.5, hasQuakes: list }), "No earthquakes match this filter.");
  assert.equal(emptyMessage({ status: "ready", filter: 0, hasQuakes: list }), null);
  assert.equal(emptyMessage({ status: "error", filter: 0, hasQuakes: list }), null);
});

test("window helpers clamp to the supported set", () => {
  assert.deepEqual(WINDOWS, [1, 7, 30]);
  assert.equal(normalizeWindow("1"), 1);
  assert.equal(normalizeWindow(30), 30);
  assert.equal(normalizeWindow(12), 7);
  assert.equal(normalizeWindow("junk"), 7);
  assert.equal(windowLabel(1), "the last 24 hours");
  assert.equal(windowLabel(7), "the last 7 days");
  assert.equal(windowLabel(30), "the last 30 days");
});

test("the status count is honest about the active filter", () => {
  const fetchedAt = Date.UTC(2026, 10, 27, 8, 0, 0);
  // Five quakes total, one at or above 6.5: the sentence must not say "5".
  assert.equal(
    countSummary({ total: 5, shown: 1, filter: 6.5, windowDays: 7, fetchedAt }),
    "1 earthquake at or above M 6.5 in the last 7 days (5 total). Updated 16:00.",
  );
  assert.equal(
    countSummary({ total: 5, shown: 5, filter: 0, windowDays: 7, fetchedAt }),
    "5 earthquakes in the last 7 days. Updated 16:00.",
  );
  assert.equal(
    countSummary({ total: 1, shown: 1, filter: 0, windowDays: 1, fetchedAt: null }),
    "1 earthquake in the last 24 hours.",
  );
});

test("badges surface the PAGER alert and tsunami flag", () => {
  assert.deepEqual(quakeBadges(quake("a", 6.9, { alert: "red", tsunami: true })), [
    { kind: "alert-red", label: "Red alert", short: "R" },
    { kind: "tsunami", label: "Tsunami possible", short: "Tsunami" },
  ]);
  assert.deepEqual(quakeBadges(quake("b", 4.0, { alert: "green" })), [
    { kind: "alert-green", label: "Green alert", short: "G" },
  ]);
  assert.deepEqual(quakeBadges(quake("c", 4.0)), []);
  // An unexpected level is ignored rather than rendered as a mystery chip.
  assert.deepEqual(quakeBadges(quake("d", 4.0, { alert: "purple" })), []);
});

test("list rows carry the badge label for screen readers", () => {
  const time = Date.UTC(2026, 10, 27, 8, 0, 0);
  const now = time + 2 * 3_600_000;
  const copy = quakeRowCopy(quake("a", 6.9, { place: "Mindoro", alert: "red", tsunami: true, time }), now);
  assert.equal(copy.label, "M 6.9 earthquake, Mindoro, 2 h ago, Red alert, Tsunami possible");
});

test("panel status copy mirrors the brand states", () => {
  const fetchedAt = Date.UTC(2026, 10, 27, 8, 0, 0);
  const now = fetchedAt + 60_000;
  assert.deepEqual(panelStatusCopy({ status: "loading", fetchedAt: null }), { state: "loading", text: "Updating…" });
  assert.deepEqual(panelStatusCopy({ status: "ready", fetchedAt, now }), { state: "live", text: "Live · updated 16:00" });
  assert.deepEqual(panelStatusCopy({ status: "empty", fetchedAt, now }), { state: "live", text: "Live · no recent quakes" });
  assert.deepEqual(panelStatusCopy({ status: "error", fetchedAt, now }), {
    state: "stale",
    text: "Stale · updated 16:00",
  });
  assert.deepEqual(panelStatusCopy({ status: "error", fetchedAt: null }), { state: "offline", text: "Offline · no data yet" });
  assert.deepEqual(panelStatusCopy({ status: "idle", fetchedAt: null }), { state: "idle", text: "Starting…" });
});

test("list rows read as relative time with the full date on hover", () => {
  const time = Date.UTC(2026, 10, 27, 8, 0, 0);
  const now = time + 3 * 3_600_000;
  assert.deepEqual(quakeRowCopy({ id: "a", mag: 5.1, place: "Mindoro, Philippines", time }, now), {
    mag: "M 5.1",
    place: "Mindoro, Philippines",
    time: "3 h ago",
    timeTitle: "27 Nov 2026, 16:00",
    badges: [],
    label: "M 5.1 earthquake, Mindoro, Philippines, 3 h ago",
  });
});

test("list rows keep unknown magnitude and time honest", () => {
  assert.deepEqual(quakeRowCopy({ id: "b", mag: null, place: "Unknown location", time: null }, 0), {
    mag: "M ?",
    place: "Unknown location",
    time: "unknown",
    timeTitle: "—",
    badges: [],
    label: "M ? earthquake, Unknown location, time unknown",
  });
});

test("kept data turns stale once it is older than the ttl", () => {
  const fetchedAt = Date.UTC(2026, 10, 27, 8, 0, 0);
  const now = fetchedAt + 5 * 60_000;
  assert.deepEqual(panelStatusCopy({ status: "ready", fetchedAt, now }), { state: "stale", text: "Stale · updated 16:00" });
});
