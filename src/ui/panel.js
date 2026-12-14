import { formatManila } from "./format.js";
import {
  DEFAULT_WINDOW_DAYS,
  emptyMessage,
  filterQuakes,
  normalizeWindow,
  panelStatusCopy,
  summaryLine,
  windowLabel,
} from "./panel-state.js";
import { quakeButton } from "./quake-button.js";
import { mountSheet } from "./sheet.js";

/** Below this width the panel is a bottom sheet. Mirrors styles.css. */
export const SHEET_QUERY = "(max-width: 759px)";

// A swarm can return hundreds of quakes; the map still draws them all.
const MAX_LIST = 100;

/**
 * Own the panel: live status, filters, quake list, detail view, and the phone
 * sheet. The caller supplies callbacks; the panel never fetches.
 */
export function mountPanel({
  onRefresh,
  onToggleQuakes,
  onToggleWeather,
  onToggleVolcanoes,
  onFilter,
  onWindow,
  onSelectQuake,
  onCloseDetail,
  onReplay,
}) {
  const byId = (id) => document.getElementById(id);
  const panel = byId("panel");
  const content = byId("panel-content");
  const statusEl = byId("status");
  const listEl = byId("quake-list");
  const latestEl = byId("latest");
  const listView = byId("view-list");
  const detailView = byId("view-detail");
  const detailTitle = byId("detail-title");
  const detailBody = byId("detail-body");
  const filterGroup = byId("filter-mag");
  const windowGroup = byId("window-days");

  let quakes = [];
  let filter = 0;
  let windowDays = DEFAULT_WINDOW_DAYS;
  let lastStatus = { status: "idle", fetchedAt: null };
  let returnTo = null;
  let listScroll = 0;
  let errorShown = false;

  const sheet = mountSheet({
    panel,
    header: byId("panel-head"),
    toggle: byId("sheet-toggle"),
    content,
    media: window.matchMedia(SHEET_QUERY),
  });

  const check = (group, value) => {
    for (const input of group.querySelectorAll("input")) input.checked = Number(input.value) === value;
  };

  function applyFilter(min) {
    filter = min;
    check(filterGroup, min);
    onFilter?.(min);
    render();
  }

  function renderList() {
    // A background refresh rebuilds the rows; keep keyboard focus in place.
    const focusedId = listEl.contains(document.activeElement) ? document.activeElement.dataset.quakeId : null;
    const matched = filterQuakes(quakes, filter);

    listEl.replaceChildren(
      ...matched.slice(0, MAX_LIST).map((quake) => {
        const li = document.createElement("li");
        li.append(quakeButton(quake, onSelectQuake));
        return li;
      }),
    );
    if (focusedId) listEl.querySelector(`[data-quake-id="${CSS.escape(focusedId)}"]`)?.focus({ preventScroll: true });

    if (matched.length > MAX_LIST) {
      const li = document.createElement("li");
      li.className = "list-empty";
      li.textContent = `Showing the newest ${MAX_LIST} of ${matched.length}.`;
      listEl.append(li);
    }

    const message =
      lastStatus.status === "ready" && !matched.length
        ? emptyMessage({ status: "ready", filter, hasQuakes: quakes, windowDays })
        : null;
    if (message) {
      const li = document.createElement("li");
      li.className = "list-empty";
      const reset = document.createElement("button");
      reset.type = "button";
      reset.className = "button";
      reset.textContent = "Show all magnitudes";
      reset.addEventListener("click", () => {
        applyFilter(0);
        filterGroup.querySelector("input:checked")?.focus();
      });
      li.append(message, reset);
      listEl.append(li);
    }

    const latest = matched[0];
    latestEl.hidden = !latest;
    latestEl.replaceChildren(...(latest ? [quakeButton(latest, onSelectQuake)] : []));
  }

  function renderStatus() {
    const copy = panelStatusCopy(lastStatus);
    byId("live-status").dataset.state = copy.state;
    byId("live-text").textContent = copy.text;

    const { status, fetchedAt } = lastStatus;
    const loading = status === "loading";
    byId("refresh").classList.toggle("is-busy", loading);
    listEl.setAttribute("aria-busy", String(loading));
    statusEl.classList.toggle("is-error", status === "error");

    const line = document.createElement("p");
    if (status === "error") {
      line.textContent = fetchedAt
        ? `Couldn't refresh. Showing data from ${formatManila(fetchedAt)}.`
        : "Couldn't load earthquakes. Check your connection.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "button";
      retry.textContent = "Try again";
      retry.addEventListener("click", () => onRefresh?.());
      statusEl.replaceChildren(line, retry);
      return;
    }

    if (status === "empty") line.textContent = `No earthquakes in ${windowLabel(windowDays)}.`;
    else if (quakes.length) line.textContent = summaryLine({ shown: filterQuakes(quakes, filter), total: quakes.length });
    else line.textContent = "Loading earthquakes…";
    statusEl.replaceChildren(line);
  }

  function render() {
    renderStatus();
    renderList();
    // Two quakes are the least that make a sequence.
    byId("replay-start").hidden = filterQuakes(quakes, filter).length < 2;
  }

  /* ---- detail view ---- */

  function showList() {
    detailView.hidden = true;
    listView.hidden = false;
    detailBody.replaceChildren();
    content.scrollTop = listScroll;
  }

  function closeDetail() {
    if (detailView.hidden) return;
    showList();
    const row = returnTo && listEl.querySelector(`[data-quake-id="${CSS.escape(returnTo)}"]`);
    // Not the search field: focusing it would raise the keyboard on a phone.
    (row || listView).focus({ preventScroll: !row });
    onCloseDetail?.();
  }

  byId("detail-back").addEventListener("click", closeDetail);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (!detailView.hidden) closeDetail();
    else if (sheet.isSheet() && sheet.isOpen()) {
      sheet.setOpen(false);
      byId("sheet-toggle").focus();
    }
  });

  /* ---- controls ---- */

  byId("replay-start").addEventListener("click", () => {
    const toggle = byId("toggle-quakes");
    if (!toggle.checked) {
      toggle.checked = true;
      onToggleQuakes?.(true);
    }
    sheet.setOpen(false); // on a phone the sheet would cover the map
    onReplay?.(filterQuakes(quakes, filter));
  });
  byId("toggle-quakes").addEventListener("change", (event) => onToggleQuakes?.(event.currentTarget.checked));
  byId("toggle-volcanoes").addEventListener("change", (event) => onToggleVolcanoes?.(event.currentTarget.checked));
  byId("toggle-weather").addEventListener("change", (event) => onToggleWeather?.(event.currentTarget.checked));
  filterGroup.addEventListener("change", (event) => applyFilter(Number(event.target.value) || 0));
  windowGroup.addEventListener("change", (event) => onWindow?.(normalizeWindow(event.target.value)));
  byId("refresh").addEventListener("click", () => onRefresh?.());

  return {
    /** Update everything the load state drives, in one pass. */
    update(next) {
      lastStatus = { status: next.status, fetchedAt: next.fetchedAt };
      quakes = next.quakes;
      windowDays = normalizeWindow(next.windowDays);
      check(windowGroup, windowDays);
      render();
      // Nothing to show at all: make sure the error and its retry are seen, but
      // only once, since automatic retries keep failing while offline.
      if (next.status === "error" && next.fetchedAt == null && !errorShown) {
        errorShown = true;
        sheet.setOpen(true);
      }
    },

    /**
     * Replace the list with a detail. `returnTo` is the quake row that gets
     * focus back when the visitor leaves.
     */
    openDetail({ title, body, returnTo: rowId = null }) {
      if (detailView.hidden) listScroll = content.scrollTop;
      returnTo = rowId;
      detailTitle.textContent = title;
      detailBody.replaceChildren(body);
      listView.hidden = true;
      detailView.hidden = false;
      content.scrollTop = 0;
      sheet.setOpen(true);
      detailTitle.focus({ preventScroll: true });
    },

    closeDetail,
    setFilter: applyFilter,
  };
}
