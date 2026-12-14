# Active volcanoes (Step 6): design and plan

2026-12-14 · Scope agreed in chat · Executed inline

**Goal:** show which Philippine volcanoes are active, and send people to the
official source for how dangerous that is.

## Sources (checked 14 Dec 2026)

| Source | Finding |
| --- | --- |
| PHIVOLCS bulletins | The authority. Mayon 2, Kanlaon 2, Taal 1, Bulusan 1, Pinatubo 0 today. No CORS, HTML only |
| Smithsonian weekly report | 2 December: Mayon at 3, already out of date. No CORS |
| NASA EONET | CORS-open. Lists Mayon and Kanlaon as open events with a start date. No alert levels, no update date |

## Approaches

1. **NASA's list for "where", PHIVOLCS by link for "how bad" (picked).** Works
   from a static site and cannot show a wrong alert level.
2. Scrape PHIVOLCS on a schedule into a JSON file. Shows the real level, but
   needs a scheduled job, breaks when their page changes, and a stalled job
   would show an old level. Worth its own decision.
3. Show the level from the Smithsonian text. Rejected: wrong today.

## Decisions

- The detail says when NASA's entry starts, that this is not an alert level, and
  links to PHIVOLCS first.
- White triangles: color on this map means magnitude, rain, or shaking.
- On by default, with a toggle that also reports "couldn't load", so a failure
  never reads as "no active volcanoes".
- Links use `volcano=EONET_17165`. Markers are reachable by keyboard.
- Reloaded hourly while the tab is visible; 20 s timeout, since EONET is slow.

## Tasks

1. Test first: `toVolcanoes` (`layers/volcano-data.js`), `volcano` in
   `ui/url-state.js`.
2. `layers/volcanoes.js`, `ui/volcano-detail.js`, wiring, legend, CSS.
3. Browser check, docs.
