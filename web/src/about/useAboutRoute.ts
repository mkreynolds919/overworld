import { useCallback, useEffect, useRef, useState } from "react";

const HASH = "#about";

/**
 * The About page lives at #about, so it can be linked to directly and the browser's
 * Back button closes it. Opening adds a history entry with the same web state; closing
 * goes back through that entry, or, when someone arrived straight at #about (so there's
 * nothing of ours to go back to), just removes the hash.
 */
export function useAboutRoute() {
  const [open, setOpen] = useState(() => window.location.hash === HASH);
  const pushed = useRef(false);

  useEffect(() => {
    const onPop = () => {
      pushed.current = false;
      setOpen(window.location.hash === HASH);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openAbout = useCallback(() => {
    if (window.location.hash === HASH) return;
    window.history.pushState(window.history.state, "", window.location.pathname + window.location.search + HASH);
    pushed.current = true;
    setOpen(true);
  }, []);

  const closeAbout = useCallback(() => {
    if (pushed.current) {
      window.history.back(); // the popstate listener closes it
    } else {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setOpen(false);
    }
  }, []);

  return { aboutOpen: open, openAbout, closeAbout };
}
