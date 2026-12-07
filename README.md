# PH Live Map

A small, fast dashboard that shows live earthquakes and click-anywhere weather on a dark map of the Philippines. It is plain JavaScript and Vite on top of Leaflet, with no backend, no accounts, and no API keys. Every state the network can put it in — loading, stale, empty, offline — is shown honestly in the UI.

![PH Live Map: earthquake circles and a weather popup over a dark map of the Philippines](docs/screenshot.png)

![Demo: quake popup, weather popup, and the mobile controls sheet](docs/demo.gif)

**Live demo:** https://arcogm.github.io/ph-live-map/

## Features

- **Earthquakes** — USGS events inside a bounding box around the Philippines (lat 4–22, lon 116–128), drawn as circles sized and colored by magnitude, over a selectable **24 h / 7 d / 30 d** window.
- **Quake popups** — place, magnitude, depth, and local time in Asia/Manila, plus **PAGER alert** (green/yellow/orange/red) and **tsunami** badges when USGS reports them.
- **Weather on click** — current temperature, feels-like, rain, wind speed and direction, and coordinates for any point you click (Open-Meteo), plus a **7-day forecast** (high/low, condition, rain chance) and a **12-hour rain strip** from the same request.
- **Place search** — a country-locked combobox in the panel: type a city or town ("Manila", "Baguio"), pick from Open-Meteo geocoding results (restricted to `countryCode=PH`), and the map flies there and opens the weather popup. Full keyboard support (Arrow keys, Enter, Escape), with a five-minute result cache. This gives keyboard users the same weather-on-a-place path that was previously click-only.
- **Philippines only** — the map's pan is clamped to a box around the country and the minimum zoom is pinned to the level where that box fills the viewport, so the view can never drift or zoom out into the rest of Asia, on any screen size.
- **Honest freshness** — data is cached for five minutes; the brand shows Live / Updating / Stale / Offline, and the app keeps the last good data when a refresh fails. Every request has a **10-second timeout**, so a hung socket lands in the normal error state instead of spinning forever.
- **Layer toggles and a magnitude filter** — All / 4.5+ / 5.5+ / 6.5+, plus a legend and a recent-earthquakes list that reads in relative time ("3 h ago") with the full Manila date on hover. The status count respects the filter (e.g. "1 earthquake at or above M 6.5 in the last 7 days (5 total)"), and an empty filter offers a one-click **Show all magnitudes** reset.
- **Responsive and keyboard friendly** — the control panel collapses to a sheet on phones, and every control (including the quake list that opens popups) is reachable by keyboard.
- **Accessible by measurement** — text and secondary chrome pass WCAG AA contrast (guarded by a test), touch targets are at least 24 px, and Lighthouse scores 100 for accessibility and best practices.

## Run it locally

```sh
npm install
npm run dev        # http://localhost:5173/
```

Build and preview the production bundle:

```sh
npm run build
npm run preview
```

Run the tests (pure logic, no network):

```sh
npm test
```

## Deploy

Pushing to `main` deploys `dist/` to GitHub Pages through `.github/workflows/deploy.yml`. Vite sets `base` to `/ph-live-map/` only in CI; local dev stays at `/`. To host under a different path, change that one line in `vite.config.js`.

## Data sources and credits

| Source | Used for | Terms |
| --- | --- | --- |
| [USGS Earthquake Catalog](https://earthquake.usgs.gov/fdsnws/event/1/) | Earthquake layer | Public domain, no key |
| [Open-Meteo](https://open-meteo.com/) | Weather on click | Free for non-commercial use, no key |
| [Esri Dark Gray Canvas](https://www.esri.com/) | Dark basemap and labels | Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors |
| [Leaflet](https://leafletjs.com/) | Map library | BSD-2-Clause |

USGS is used instead of PHIVOLCS because PHIVOLCS has no clean public API that can be confirmed; the catalogue is global and filtered to the Philippine bounding box. Please keep the attribution in the footer and here if you fork this.

The design doc originally chose CARTO dark tiles. When building, CARTO began watermarking keyless tiles with "API KEY REQUIRED", so the basemap moved to Esri's keyless Dark Gray Canvas (verified 2026-11-27). The switch is two tile URLs in `src/main.js`.

## How it is put together

- `index.html` — page shell, map container, control panel, credits.
- `src/main.js` — map setup (Philippines-clamped bounds and zoom floor), tile layers, click routing, load and refresh state, time-window selection, and the search → fly → weather wiring.
- `src/layers/earthquakes.js` — USGS fetch, quake model, and Leaflet layer with alert/tsunami badges.
- `src/layers/quake-data.js` — USGS URL builder, window clamp, and `toQuake()` model.
- `src/layers/weather.js` — Open-Meteo fetch, click pin, weather popup, 7-day forecast, and 12 h rain strip.
- `src/layers/weather-data.js` — request builder, `toWeather()` model (current + daily + hourly), and five-minute cache.
- `src/ui/search.js` — the place-search combobox: debounced input, keyboard (Arrow/Enter/Escape), and result list.
- `src/ui/search-data.js` — geocoding request builder (`countryCode=PH`), `toPlaces()` model, and five-minute cache.
- `src/ui/panel.js` — toggles, magnitude filter, time-window selector, legend, quake list, status messages.
- `src/ui/panel-state.js` — pure panel logic: filtering, honest counts, badges, row copy, empty messages.
- `src/ui/freshness.js` — the five-minute staleness check and silent background refresh.
- `src/utils/cache.js` — tiny in-memory TTL cache with an injectable clock.
- `src/utils/http.js` — `fetchWithTimeout` (10 s `AbortController`) shared by both APIs.
- `src/ui/format.js` — pure formatting helpers (Manila time, depth, compass, bins).

Tests live in `test/` (`node --test`), including a contrast guard that reads the CSS tokens, so an inaccessible `--faint` fails CI rather than shipping, a `fetchWithTimeout` test that proves a hung request aborts, a `toWeather` test that pins the daily/hourly forecast mapping, and a `search` test that proves the geocoding query is locked to the Philippines.

To rebuild `docs/demo.gif` from frame PNGs: `node tools/make-demo-gif.mjs a.png b.png c.png` (no ffmpeg needed).

## Accessibility notes

All chrome is ordinary buttons, checkboxes, selects, and a standard combobox, so focus and activation come from the browser. Status changes are announced through an `aria-live="polite"` region, and the spinner respects `prefers-reduced-motion`. Earthquake popups can be opened from the keyboard through the labelled quake list in the panel; each list row exposes magnitude, place, and relative time as its accessible name. The place search is a real `listbox` combobox: type to query the Philippines, move with Arrow keys, select with Enter, dismiss with Escape, and results are announced through a polite live region. Secondary text uses `--faint`, which clears 4.5:1 on both panel surfaces (enforced by `test/contrast.test.js`), and credits/footer links have 24 px touch targets. Weather is now reachable without a pointer through place search; clicking the map still works for everyone else.

## What I learned

- Designing failure states first made the happy path simpler: one status object drives the brand, the panel, and the map card, so "offline" never means a blank map.
- A five-minute cache plus visibility checks is enough to feel live without hammering a free API; the interesting part was deciding when data is stale versus merely old.
- A timeout is part of the failure surface, not an afterthought: routing both APIs through one `fetchWithTimeout` turned "spins forever with no retry" into the same error state the rest of the app already handles.
- The number in the status bar is a claim. Making it say "at or above M 6.5 … (5 total)" instead of a flat "5" was a one-function change that removed the most visible lie on the page.
- Free tile providers change their terms without notice. Checking the actual tiles in a browser, not just the docs, caught CARTO's new watermark before it shipped.
- Splitting pure fetch/format logic from Leaflet view code made the whole data layer testable with `node:test` and no DOM — and let me drive a headless browser to prove the badges and window selector without shipping a test dependency.
- "Only the Philippines" is a behavior, not a center point. Clamping the pan box was the obvious half; the other half was pinning the minimum zoom to the level where the box fits, because a wide desktop viewport at a fixed zoom still shows Vietnam and Indonesia.
- A combobox that fires on every keystroke is a rate-limit bug waiting to happen, so search debounces, caches result URLs for five minutes, and ignores stale responses with a request id — the same pattern the quake refresh already used.
