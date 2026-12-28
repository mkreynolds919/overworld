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

/** How far ahead (ms) a release's speed is projected when choosing where to settle. */
export const PROJECT_MS = 300;

/**
 * Where the sheet settles when a drag is let go. The release point is carried forward
 * by the finger's speed and the sheet settles at the height nearest that projected
 * point, so a long or fast swipe goes straight from full to peek (or back) without
 * stopping at half. A flick always moves at least one height in its direction from
 * where the drag started. `velocity` is px per ms, positive when moving up.
 */
export function settleSnap(
  from: SheetSnap,
  height: number,
  velocity: number,
  heights: Record<SheetSnap, number>,
): SheetSnap {
  const target = nearestSnap(height + velocity * PROJECT_MS, heights);
  if (Math.abs(velocity) < FLICK_SPEED) return target;
  const start = ORDER.indexOf(from);
  const end = ORDER.indexOf(target);
  if (velocity > 0) return ORDER[Math.max(end, Math.min(start + 1, ORDER.length - 1))];
  return ORDER[Math.min(end, Math.max(start - 1, 0))];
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
