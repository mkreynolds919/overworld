import { useCallback, useEffect, useRef, useState } from "react";
import type { EdgeType, GameSummary } from "../api/types";
import type { Point } from "./geometry";
import type { WebState } from "./model";
import { fromSearch, toSearch, type WebLocation } from "./urlState";

export interface Crumb {
  id: number;
  name: string;
}

/** What the browser keeps with each history entry. */
interface EntryState {
  idx: number;
  trail: Crumb[];
}

/** A web exactly as it was on screen, kept in memory so going back needs no requests. */
export interface Snapshot {
  web: WebState;
  positions: ReadonlyMap<number, Point>;
  types: readonly EdgeType[];
}

interface Args {
  web: WebState | null;
  positions: ReadonlyMap<number, Point>;
  types: readonly EdgeType[];
  /** True while requests are running; the URL waits until the web has settled. */
  busy: boolean;
  onStart: (game: GameSummary) => void;
  onRestore: (snapshot: Snapshot) => void;
  onReplay: (loc: WebLocation) => void;
  onClear: () => void;
}

const MAX_SNAPSHOTS = 30;

function readEntry(): EntryState {
  const state = window.history.state as Partial<EntryState> | null;
  return { idx: state?.idx ?? 0, trail: state?.trail ?? [] };
}

/**
 * Keeps the web in step with browser history. Starting a new web pushes an entry; Back,
 * Forward and breadcrumbs move through entries. Each entry's URL fully describes its web
 * (so links and refreshes work), and an in-memory snapshot restores it exactly when we
 * have one. The browser's history is the single source of truth for "where are we".
 */
export function useWebHistory({ web, positions, types, busy, onStart, onRestore, onReplay, onClear }: Args) {
  const [trail, setTrail] = useState<Crumb[]>(() => readEntry().trail);
  const idx = useRef(readEntry().idx);
  const snapshots = useRef(new Map<number, Snapshot>());
  // The query string the web on screen matches. A Back or Forward that lands on the same
  // entry number and query only changed the hash (the About page opening or closing),
  // so the web stays as it is.
  const shownSearch = useRef(window.location.search);

  // Latest values and callbacks, readable from event handlers without re-subscribing.
  const latest = useRef({ web, positions, types, onRestore, onReplay, onClear });
  useEffect(() => {
    latest.current = { web, positions, types, onRestore, onReplay, onClear };
  });

  const saveCurrent = useCallback(() => {
    const { web: w, positions: p, types: t } = latest.current;
    if (w) snapshots.current.set(idx.current, { web: w, positions: p, types: t });
  }, []);

  // Arriving at an entry: from a link or refresh on first load, or via Back/Forward.
  useEffect(() => {
    const arrive = () => {
      const { onRestore: restore, onReplay: replay, onClear: clear } = latest.current;
      shownSearch.current = window.location.search;
      const loc = fromSearch(window.location.search);
      if (!loc) return clear();
      const saved = snapshots.current.get(idx.current);
      if (saved && saved.web.root === loc.root) restore(saved);
      else replay(loc);
    };

    arrive();
    const onPop = () => {
      const entry = readEntry();
      if (entry.idx === idx.current && window.location.search === shownSearch.current) return;
      saveCurrent();
      idx.current = entry.idx;
      setTrail(entry.trail);
      arrive();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [saveCurrent]);

  // Keep the current entry's URL describing the web as it is now (filters, expansions,
  // focus), without adding entries: only starting a new web does that.
  useEffect(() => {
    if (!web || busy) return;
    const search = toSearch({ root: web.root, open: [...web.expanded], focus: web.focus, types: [...types] });
    if (search !== window.location.search) {
      // Keep a hash (#about) if there is one.
      window.history.replaceState({ idx: idx.current, trail } satisfies EntryState, "", search + window.location.hash);
      shownSearch.current = search;
    }
  }, [web, types, busy, trail]);

  /** Pruning for a new entry: everything after it is gone from the browser's history. */
  const dropFutureSnapshots = useCallback(() => {
    for (const key of [...snapshots.current.keys()]) {
      if (key >= idx.current || key < idx.current - MAX_SNAPSHOTS) snapshots.current.delete(key);
    }
  }, []);

  const goTo = useCallback(
    (game: GameSummary) => {
      const { web: w, types: t } = latest.current;
      const crumb = { id: game.id, name: game.display_name };
      const search = toSearch({ root: game.id, open: [], focus: game.id, types: [...t] });

      if (!w) {
        // A web started from the welcome page replaces it rather than stacking on top of
        // it. The entry keeps its number: after going home from the logo there are webs
        // before it in the browser's history, and their snapshots are filed by number.
        setTrail([crumb]);
        window.history.replaceState({ idx: idx.current, trail: [crumb] } satisfies EntryState, "", search);
        shownSearch.current = search;
      } else {
        saveCurrent();
        const rootName = w.nodes.get(w.root)?.display_name ?? "";
        const base = trail.length > 0 ? trail : [{ id: w.root, name: rootName }];
        const next = [...base.slice(0, idx.current + 1), crumb];
        idx.current += 1;
        dropFutureSnapshots();
        setTrail(next);
        window.history.pushState({ idx: idx.current, trail: next } satisfies EntryState, "", search);
        shownSearch.current = search;
      }
      onStart(game);
    },
    [trail, saveCurrent, dropFutureSnapshots, onStart],
  );

  /**
   * Back to the welcome page, as a new history entry, so the browser's Back button
   * returns to the web you were on.
   */
  const goHome = useCallback(() => {
    if (!latest.current.web) return; // already there
    saveCurrent();
    idx.current += 1;
    dropFutureSnapshots();
    setTrail([]);
    window.history.pushState({ idx: idx.current, trail: [] } satisfies EntryState, "", window.location.pathname);
    shownSearch.current = "";
    latest.current.onClear();
  }, [saveCurrent, dropFutureSnapshots]);

  const back = useCallback(() => window.history.back(), []);
  const jumpTo = useCallback((level: number) => window.history.go(level - idx.current), []);

  return { trail, goTo, goHome, back, jumpTo, canGoBack: trail.length > 1 };
}
