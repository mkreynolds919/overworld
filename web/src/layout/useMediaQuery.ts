import { useSyncExternalStore } from "react";

/** Phones and narrow windows: the layout switches to a bottom sheet below this width. */
export const PHONE_QUERY = "(max-width: 767px)";

/**
 * Whether a CSS media query matches, kept in sync as the window resizes or a phone
 * rotates. CSS handles most of the mobile layout; this is for the few behaviors that
 * have to live in code, like the bottom sheet.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia?.(query);
      if (!list) return () => {};
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}
