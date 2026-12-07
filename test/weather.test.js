import { test } from "node:test";
import assert from "node:assert/strict";

import { buildWeatherUrl, roundCoord, toWeather } from "../src/layers/weather-data.js";

test("weather url asks for exactly the fields the popup shows", () => {
  const url = new URL(buildWeatherUrl(14.5995, 120.9842));

  assert.equal(url.origin + url.pathname, "https://api.open-meteo.com/v1/forecast");
  assert.equal(url.searchParams.get("latitude"), "14.5995");
  assert.equal(url.searchParams.get("longitude"), "120.9842");
  assert.equal(url.searchParams.get("timezone"), "Asia/Manila");
  assert.equal(url.searchParams.get("forecast_days"), "7");
  assert.equal(url.searchParams.get("forecast_hours"), "12");
  assert.deepEqual(url.searchParams.get("current").split(","), [
    "temperature_2m",
    "apparent_temperature",
    "precipitation",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m",
  ]);
  assert.deepEqual(url.searchParams.get("daily").split(","), [
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_probability_max",
    "precipitation_sum",
  ]);
  assert.deepEqual(url.searchParams.get("hourly").split(","), [
    "precipitation_probability",
    "precipitation",
  ]);
});

test("nearby clicks share one cache entry via 4-dp rounding", () => {
  assert.equal(roundCoord(14.59951), 14.5995);
  assert.equal(roundCoord(120.98424), 120.9842);
  assert.equal(buildWeatherUrl(14.59951, 120.98424), buildWeatherUrl(14.5995, 120.9842));
});

const sample = {
  current: {
    time: "2026-12-07T12:00",
    temperature_2m: 31.2,
    apparent_temperature: 36.4,
    precipitation: 0.2,
    weather_code: 61,
    wind_speed_10m: 14,
    wind_direction_10m: 220,
  },
  daily: {
    time: ["2026-12-07", "2026-12-08"],
    weather_code: [61, 3],
    temperature_2m_max: [33.1, 34.9],
    temperature_2m_min: [24.8, 25.6],
    precipitation_probability_max: [80, 20],
    precipitation_sum: [4.2, 0],
  },
  hourly: {
    time: ["2026-12-07T12:00", "2026-12-07T13:00", "2026-12-07T14:00"],
    precipitation_probability: [80, 55, null],
    precipitation: [1.1, 0.2, 0],
  },
};

test("toWeather maps current conditions", () => {
  const result = toWeather(sample, 1_000);

  assert.equal(result.tempC, 31.2);
  assert.equal(result.feelsC, 36.4);
  assert.equal(result.rainMm, 0.2);
  assert.equal(result.windDirDeg, 220);
  assert.equal(result.code, 61);
  assert.equal(result.fetchedAt, 1_000);
  assert.equal(result.time, "2026-12-07T12:00");
});

test("toWeather maps the seven-day forecast", () => {
  const result = toWeather(sample);

  assert.deepEqual(result.daily, [
    { date: "2026-12-07", code: 61, minC: 24.8, maxC: 33.1, rainChance: 80, rainMm: 4.2 },
    { date: "2026-12-08", code: 3, minC: 25.6, maxC: 34.9, rainChance: 20, rainMm: 0 },
  ]);
});

test("toWeather maps the hourly rain strip and tolerates a null chance", () => {
  const result = toWeather(sample);

  assert.deepEqual(result.hourly, [
    { time: "2026-12-07T12:00", chance: 80, mm: 1.1 },
    { time: "2026-12-07T13:00", chance: 55, mm: 0.2 },
    { time: "2026-12-07T14:00", chance: null, mm: 0 },
  ]);
});

test("toWeather yields empty forecast arrays when fields are absent", () => {
  const result = toWeather({ current: sample.current });

  assert.deepEqual(result.daily, []);
  assert.deepEqual(result.hourly, []);
});

test("toWeather throws when current conditions are missing", () => {
  assert.throws(() => toWeather({}), /no current conditions/);
});
