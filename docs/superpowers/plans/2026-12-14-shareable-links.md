# Shareable links (Step 5): design and plan

2026-12-14 · Scope agreed in chat · Executed inline

**Goal:** send someone exactly what you are looking at.

## Approaches

1. **Query parameters plus browser history (picked).** Readable, works on static
   hosting, and Back closes a detail.
2. URL hash. Never reaches the server, but collides with the skip link.
3. A share button that builds a link, with a fixed address bar. Reload and Back
   would still lose the view.

## The link

`?days=30&mag=4.5&quake=us7000tyek`, or `&at=10.32,123.89`, plus `&radar=1`.
Defaults are left out. Parameters that are not ours are kept.

## Decisions

- Opening or closing a detail adds a history entry; filters and radar replace
  the current one.
- "Near you" is never written to the address. Its history entry holds only a
  flag, and Back reopens it only while the position is still in memory.
- A link carries coordinates, not a place name: a name in the address could say
  anything. The app titles the view "Weather near Cebu" from its own city list.
- A linked quake that is no longer in the time window is fetched by its id and
  drawn on the map. Unknown ids, and quakes outside the map, say so.
- Bad values fall back to the defaults.
- Share: the system sheet on touch devices, otherwise copy to the clipboard. If
  both fail, point to the address bar.

## Tasks

1. Test first: `parseView`, `buildSearch` (`ui/url-state.js`), `weatherTitle`
   (`utils/geo.js`), `inCoverage` (`utils/geo.js`).
2. `loadQuake` (`layers/quake-data.js`), temporary circle in `earthquakes.js`,
   `ui/share.js`, wiring.
3. Browser check, code review of the whole uncommitted change, docs.
