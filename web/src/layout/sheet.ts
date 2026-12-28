/** The three resting heights of the bottom sheet on phones. */
export type SheetSnap = "peek" | "half" | "full";

export const PEEK_PX = 132;

/** Heights in pixels for a sheet whose container is `container` pixels tall. */
export function snapHeights(container: number): Record<SheetSnap, number> {
  const full = Math.max(PEEK_PX, container - 12);
  return { peek: PEEK_PX, half: Math.max(PEEK_PX, Math.min(full, Math.round(container * 0.52))), full };
}

/** Where a drag that ended at `height` should settle: the nearest resting height. */
export function nearestSnap(height: number, heights: Record<SheetSnap, number>): SheetSnap {
  let best: SheetSnap = "peek";
  for (const snap of ["peek", "half", "full"] as const) {
    if (Math.abs(heights[snap] - height) < Math.abs(heights[best] - height)) best = snap;
  }
  return best;
}

/** Tapping the handle steps up through the heights, then back down to peek. */
export function nextSnap(snap: SheetSnap): SheetSnap {
  return snap === "peek" ? "half" : snap === "half" ? "full" : "peek";
}

/** A release faster than this (px per ms) counts as a flick. */
export const FLICK_SPEED = 0.5;

const ORDER: SheetSnap[] = ["peek", "half", "full"];

/**
 * Where the sheet settles when a drag is let go. A flick moves one height in the
 * direction of the flick, measured from where the drag started; a slow release
 * settles at the nearest height. `velocity` is positive when moving up.
 */
export function settleSnap(
  from: SheetSnap,
  height: number,
  velocity: number,
  heights: Record<SheetSnap, number>,
): SheetSnap {
  if (Math.abs(velocity) < FLICK_SPEED) return nearestSnap(height, heights);
  const i = ORDER.indexOf(from) + (velocity > 0 ? 1 : -1);
  return ORDER[Math.max(0, Math.min(ORDER.length - 1, i))];
}

/**
 * Whether a vertical swipe that starts on the sheet's content should move the sheet
 * rather than scroll the content. Below full height every swipe moves the sheet. At
 * full height, only a downward swipe made while the content is scrolled to the top.
 * `dy` is positive when the finger moves up.
 */
export function swipeMovesSheet(snap: SheetSnap, dy: number, scrollTop: number): boolean {
  if (snap !== "full") return true;
  return dy < 0 && scrollTop <= 0;
}
