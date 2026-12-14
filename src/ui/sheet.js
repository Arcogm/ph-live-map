const FLICK = 0.4; // px per ms
const TAP_SLOP = 6; // px

/**
 * Where a dragged sheet should rest. A flick wins; otherwise the sheet goes
 * to whichever edge it was left closer to. `dy` is negative when dragged up.
 */
export function settleSheet({ open, dy, travel, velocity }) {
  if (Math.abs(velocity) >= FLICK) return velocity < 0;
  const raised = (open ? travel : 0) - dy;
  return raised > travel / 2;
}

/**
 * Turn the panel into a bottom sheet while `media` matches. Collapsed, it
 * still shows its header; everything else is inert so focus cannot land on
 * something off-screen.
 */
export function mountSheet({ panel, header, toggle, content, media }) {
  let open = false;
  let drag = null;
  let suppressClick = false;

  const peek = () => header.offsetHeight;
  const travel = () => panel.offsetHeight - peek();

  function sync() {
    document.documentElement.style.setProperty("--peek", `${peek()}px`);
    panel.classList.toggle("is-open", open);
    content.inert = media.matches && !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Collapse the panel" : "Expand the panel");
  }

  function setOpen(next) {
    open = next;
    sync();
  }

  function endDrag(event) {
    if (!drag) return;
    const { startY, lastV, moved } = drag;
    drag = null;
    panel.classList.remove("is-dragging");
    panel.style.removeProperty("transform");
    if (!moved) return;
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);
    if (event.type === "pointercancel") return;
    setOpen(settleSheet({ open, dy: event.clientY - startY, travel: travel(), velocity: lastV }));
  }

  header.addEventListener("pointerdown", (event) => {
    if (!media.matches || event.button !== 0) return;
    drag = { startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, lastV: 0, moved: false };
  });

  window.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) < TAP_SLOP) return;
    drag.moved = true;
    panel.classList.add("is-dragging");
    const elapsed = event.timeStamp - drag.lastT;
    if (elapsed > 0) drag.lastV = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastT = event.timeStamp;
    const limit = travel();
    const offset = Math.max(0, Math.min(limit, (open ? 0 : limit) + dy));
    panel.style.transform = `translateY(${offset}px)`;
  });
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  // A drag that ends on a button must not also press it.
  header.addEventListener(
    "click",
    (event) => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  toggle.addEventListener("click", () => setOpen(!open));
  media.addEventListener("change", sync);
  new ResizeObserver(sync).observe(header);

  return { setOpen, isOpen: () => open, isSheet: () => media.matches };
}
