import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

export const THEME_KEY = "overworld-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function systemTheme(): Theme {
  return window.matchMedia?.(DARK_QUERY).matches ? "dark" : "light";
}

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // storage can be unavailable (privacy modes, sandboxed frames)
  }
}

/**
 * Light or dark. Follows the operating system until the user picks one with the toggle;
 * the pick is remembered. The theme is applied as data-theme on <html>, which the CSS
 * variables in global.css switch on. index.html sets it once before React loads, so the
 * page never flashes the wrong theme.
 */
export function useTheme() {
  const [saved, setSaved] = useState<Theme | null>(savedTheme);
  const [system, setSystem] = useState<Theme>(systemTheme);

  useEffect(() => {
    const query = window.matchMedia?.(DARK_QUERY);
    if (!query) return;
    const onChange = () => setSystem(query.matches ? "dark" : "light");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const theme = saved ?? system;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setSaved(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // still switches for this visit
    }
  };

  return { theme, toggle };
}
