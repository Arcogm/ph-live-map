import { MIN_QUERY_LENGTH, normalizeQuery, placeLabel, searchPlaces } from "./search-data.js";

export { MAX_RESULTS, MIN_QUERY_LENGTH, buildSearchUrl, normalizeQuery, placeLabel, searchPlaces, toPlaces } from "./search-data.js";

const DEBOUNCE_MS = 250;

function setExpanded(input, expanded) {
  input.setAttribute("aria-expanded", expanded ? "true" : "false");
}

/**
 * Place search bound to the combobox markup in `index.html`.
 *
 * Typing debounces a geocoding request restricted to the Philippines; the
 * results list is a real `listbox` with Arrow keys, Enter, and Escape, so
 * keyboard users can pick a place the map would otherwise only offer by
 * pointing and clicking. The caller decides what a selection does.
 */
export function mountSearch({ onSelect } = {}) {
  const form = document.getElementById("place-search");
  const input = document.getElementById("place-input");
  const list = document.getElementById("place-results");
  const status = document.getElementById("search-status");

  if (!form || !input || !list) return { announce() {} };

  let places = [];
  let active = -1;
  let requestId = 0;
  let timer = null;
  const optionIds = new Map();

  /** Spoken always; shown only when the visitor needs to act on it. */
  function announce(message, { visible = false } = {}) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("sr-only", !visible);
  }

  function optionId(place) {
    let id = optionIds.get(place.id);
    if (!id) {
      id = `place-option-${optionIds.size}`;
      optionIds.set(place.id, id);
    }
    return id;
  }

  function setActive(next) {
    if (!places.length) return;
    active = Math.max(0, Math.min(places.length - 1, next));
    for (const [index, li] of [...list.children].entries()) {
      const isActive = index === active;
      li.classList.toggle("is-active", isActive);
      li.setAttribute("aria-selected", isActive ? "true" : "false");
      if (isActive) input.setAttribute("aria-activedescendant", li.id);
    }
    list.children[active]?.scrollIntoView({ block: "nearest" });
  }

  function close({ keepValue = true } = {}) {
    list.hidden = true;
    list.replaceChildren();
    places = [];
    active = -1;
    input.removeAttribute("aria-activedescendant");
    setExpanded(input, false);
    if (!keepValue) input.value = "";
  }

  function renderResults(query) {
    list.replaceChildren();
    active = -1;
    input.removeAttribute("aria-activedescendant");

    if (!places.length) {
      list.hidden = true;
      setExpanded(input, false);
      announce(`No places in the Philippines match “${query}”.`, { visible: true });
      return;
    }

    for (const place of places) {
      const li = document.createElement("li");
      li.className = "search-option";
      li.id = optionId(place);
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");

      const name = document.createElement("span");
      name.className = "search-option-name";
      name.textContent = place.name;

      const region = document.createElement("span");
      region.className = "search-option-region";
      region.textContent = place.region;

      li.append(name, region);
      li.addEventListener("mousedown", (event) => {
        event.preventDefault();
        select(place);
      });
      list.append(li);
    }

    list.hidden = false;
    setExpanded(input, true);
    announce(`${places.length} place${places.length === 1 ? "" : "s"} found.`);
  }

  function select(place) {
    input.value = placeLabel(place);
    close();
    announce(""); // the detail view takes focus and names the place
    onSelect?.(place);
  }

  async function run(rawQuery) {
    const query = normalizeQuery(rawQuery);
    if (!query) {
      close();
      return;
    }

    const id = ++requestId;
    setExpanded(input, true);
    announce("Searching…");

    try {
      const result = await searchPlaces(query);
      if (id !== requestId) return;
      places = result.places;
      renderResults(result.query ?? query);
    } catch {
      if (id !== requestId) return;
      places = [];
      list.hidden = true;
      setExpanded(input, false);
      announce("Couldn't search for places. Check your connection and try again.", { visible: true });
    }
  }

  input.addEventListener("input", () => {
    clearTimeout(timer);
    const value = input.value;
    if (!normalizeQuery(value)) {
      close();
      return;
    }
    timer = setTimeout(() => run(value), DEBOUNCE_MS);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      if (list.hidden && normalizeQuery(input.value)) {
        event.preventDefault();
        clearTimeout(timer);
        run(input.value);
        return;
      }
      if (!places.length) return;
      event.preventDefault();
      setActive(active + 1);
    } else if (event.key === "ArrowUp") {
      if (!places.length) return;
      event.preventDefault();
      setActive(active <= 0 ? places.length - 1 : active - 1);
    } else if (event.key === "Enter") {
      if (!list.hidden && places.length) {
        event.preventDefault();
        select(places[active >= 0 ? active : 0]);
      }
    } else if (event.key === "Escape") {
      if (!list.hidden) {
        event.preventDefault();
        close();
      }
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (places.length) select(places[active >= 0 ? active : 0]);
  });

  form.addEventListener("focusout", (event) => {
    if (!form.contains(event.relatedTarget)) close();
  });

  return { announce };
}
