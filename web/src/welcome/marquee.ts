/**
 * The strip shows its games twice, back to back, so it can move forever: when the
 * position passes the end of the first copy it jumps back by one copy's width, which
 * looks identical. This keeps a position inside [0, loop).
 */
export function wrapPosition(pos: number, loop: number): number {
  if (loop <= 0) return pos;
  return ((pos % loop) + loop) % loop;
}

/** Cruising speed in px per second (positive moves the games to the left). */
export const MARQUEE_SPEED = 28;

/** How quickly a throw fades back to cruising speed: the time constant, in seconds. */
export const SETTLE_SECONDS = 0.7;

/** The fastest a throw can send it, px per second. */
export const MAX_SPEED = 4000;

/**
 * One frame of the strip's motion: the speed relaxes exponentially toward `target`,
 * losing about 63% of the difference every `tau` seconds. That makes a flick coast
 * and fade smoothly, with no stop and no jump in speed.
 */
export function relaxVelocity(v: number, target: number, dt: number, tau = SETTLE_SECONDS): number {
  return target + (v - target) * Math.exp(-dt / tau);
}

export function clampSpeed(v: number): number {
  return Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v));
}
