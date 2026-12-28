/**
 * The strip shows its games twice, back to back, so it can scroll forever: when the
 * position passes the end of the first copy it jumps back by one copy's width, which
 * looks identical. These keep a position inside [0, loop).
 */
export function wrapPosition(pos: number, loop: number): number {
  if (loop <= 0) return pos;
  return ((pos % loop) + loop) % loop;
}

/** Auto-scroll speed in px per second. */
export const MARQUEE_SPEED = 28;

/** How long the strip waits after someone stops interacting before moving again. */
export const RESUME_AFTER_MS = 2500;
