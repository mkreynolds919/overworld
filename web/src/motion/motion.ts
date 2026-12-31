import { useState } from "react";

const KEY = "overworld-motion";
const systemQuery = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;

/**
 * Whether to keep motion to a minimum: the visitor turned on "Reduce motion" on the
 * About page, or their device asks for less motion. Cheap enough to call every frame.
 */
export function lessMotion(): boolean {
  return document.documentElement.dataset.motion === "reduce" || !!systemQuery?.matches;
}

function readSetting(): boolean {
  try {
    return localStorage.getItem(KEY) === "reduce";
  } catch {
    return false; // storage can be blocked (private modes, some embeds)
  }
}

/**
 * The site-wide "Reduce motion" setting, remembered on this device. It's applied as
 * data-motion="reduce" on <html> (index.html sets it before first paint, like the
 * theme), which global.css uses to calm animations everywhere.
 */
export function useReduceMotionSetting(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(readSetting);
  const update = (next: boolean) => {
    setOn(next);
    if (next) document.documentElement.dataset.motion = "reduce";
    else delete document.documentElement.dataset.motion;
    try {
      if (next) localStorage.setItem(KEY, "reduce");
      else localStorage.removeItem(KEY);
    } catch {
      // applies for this visit, just isn't remembered
    }
  };
  return [on, update];
}
