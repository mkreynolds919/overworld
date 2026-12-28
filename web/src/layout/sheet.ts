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
