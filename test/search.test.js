import { test } from "node:test";
import assert from "node:assert/strict";

import {
  MAX_RESULTS,
  MIN_QUERY_LENGTH,
  buildSearchUrl,
  normalizeQuery,
  placeLabel,
  toPlaces,
} from "../src/ui/search-data.js";

test("search url restricts geocoding to the Philippines", () => {
  const url = new URL(buildSearchUrl("Manila"));

  assert.equal(url.origin + url.pathname, "https://geocoding-api.open-meteo.com/v1/search");
  assert.equal(url.searchParams.get("name"), "Manila");
  assert.equal(url.searchParams.get("countryCode"), "PH");
  assert.equal(url.searchParams.get("count"), String(MAX_RESULTS));
  assert.equal(url.searchParams.get("language"), "en");
  assert.equal(url.searchParams.get("format"), "json");
});

test("search url accepts a custom result count", () => {
  const url = new URL(buildSearchUrl("Cebu", { count: 3 }));
  assert.equal(url.searchParams.get("count"), "3");
});

test("queries are trimmed and must clear the minimum length", () => {
  assert.equal(MIN_QUERY_LENGTH, 2);
  assert.equal(normalizeQuery("  Cebu   City "), "Cebu City");
  assert.equal(normalizeQuery("a"), null);
  assert.equal(normalizeQuery("   "), null);
  assert.equal(normalizeQuery(null), null);
});

test("toPlaces maps the geocoding payload the list needs", () => {
  const payload = {
    results: [
      {
        id: 1701668,
        name: "Manila",
        latitude: 14.6042,
        longitude: 120.9822,
        timezone: "Asia/Manila",
        country_code: "PH",
        admin1: "National Capital Region",
        admin2: "Capital District",
      },
    ],
  };

  assert.deepEqual(toPlaces(payload), [
    {
      id: 1701668,
      name: "Manila",
      region: "Capital District, National Capital Region",
      lat: 14.6042,
      lon: 120.9822,
      timezone: "Asia/Manila",
    },
  ]);
});

test("toPlaces drops repeats and malformed rows", () => {
  const payload = {
    results: [
      { id: 1, name: "Cebu", latitude: 10.3, longitude: 123.9, admin1: "Central Visayas" },
      { id: 1, name: "Cebu", latitude: 10.3, longitude: 123.9, admin1: "Central Visayas" },
      { id: 2, name: "Broken", latitude: "10", longitude: 123.9 },
      null,
      { id: 3, name: "Davao", latitude: 7.1, longitude: 125.6, admin1: "Davao Region", admin2: "Davao Region" },
    ],
  };

  const places = toPlaces(payload);
  assert.deepEqual(places.map((p) => p.name), ["Cebu", "Davao"]);
  assert.equal(places[1].region, "Davao Region");
});

test("toPlaces returns an empty array when there are no matches", () => {
  assert.deepEqual(toPlaces({}), []);
  assert.deepEqual(toPlaces({ results: [] }), []);
  assert.deepEqual(toPlaces(null), []);
});

test("placeLabel joins the name and region, with a plain-name fallback", () => {
  assert.equal(placeLabel({ name: "Manila", region: "Capital District" }), "Manila · Capital District");
  assert.equal(placeLabel({ name: "Manila", region: "" }), "Manila");
});
