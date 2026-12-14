/**
 * Pixel math for framing the map in the part of the window the panel leaves
 * free. Pure, so it is testable without Leaflet. `insets` are the covered
 * pixels on each side: { left, bottom }.
 */

/** Where the view center must be for `point` to land mid-way in the free area. */
export function centerFor(point, insets) {
  return { x: point.x - insets.left / 2, y: point.y + insets.bottom / 2 };
}

/** True when a container point is in the free area, `margin` px from its edges. */
export function isClear(point, size, insets, margin = 40) {
  return (
    point.x >= insets.left + margin &&
    point.x <= size.x - margin &&
    point.y >= margin &&
    point.y <= size.y - insets.bottom - margin
  );
}
