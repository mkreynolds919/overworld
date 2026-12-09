import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Api } from "../api/games";
import { ApiError } from "../api/http";
import type { EdgeType, GameSummary, Neighbor } from "../api/types";
import { NEIGHBOR_FETCH, expand, focusOn, replay, startWeb, type WebState } from "./model";

export interface UseWeb {
  web: WebState | null;
  pending: ReadonlySet<number>;
  error: string | null;
  /** A brand-new web from one game. */
  start: (game: GameSummary) => void;
  /** Focus a game, expanding it if it hasn't been yet. */
  open: (id: number) => void;
  /** Rebuild a web from its root and expansion order, e.g. after a filter change or from a link. */
  replayWeb: (root: GameSummary | number, plan: readonly number[], focus: number, types: readonly EdgeType[]) => void;
  /** Put back a web exactly as it was (no network), e.g. when going back; null clears it. */
  restore: (web: WebState | null) => void;
}

function message(err: unknown, fallback: string) {
  return err instanceof ApiError && err.status === 0 ? "Can't reach the server" : fallback;
}

export function useWeb(
  types: readonly EdgeType[],
  fetchNeighbors: Api["neighbors"] = api.neighbors,
  fetchGame: Api["game"] = api.game,
): UseWeb {
  const [web, setWeb] = useState<WebState | null>(null);
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(new Set<AbortController>());

  useEffect(() => {
    const flights = inFlight.current;
    return () => {
      for (const c of flights) c.abort();
    };
  }, []);

  /** Cancels everything in flight: the web is about to be replaced. */
  const reset = useCallback(() => {
    for (const c of inFlight.current) c.abort();
    inFlight.current.clear();
    setPending(new Set());
    setError(null);
  }, []);

  const track = useCallback((ids: readonly number[]) => {
    const controller = new AbortController();
    inFlight.current.add(controller);
    setPending((p) => new Set([...p, ...ids]));
    const done = () => {
      inFlight.current.delete(controller);
      if (controller.signal.aborted) return;
      setPending((p) => new Set([...p].filter((id) => !ids.includes(id))));
    };
    return { signal: controller.signal, done };
  }, []);

  const load = useCallback(
    (id: number) => {
      const { signal, done } = track([id]);
      setError(null);
      fetchNeighbors(id, types, NEIGHBOR_FETCH, signal)
        .then((page) => {
          if (signal.aborted) return;
          setWeb((w) => (w ? { ...expand(w, id, page.neighbors), focus: w.focus } : w));
        })
        .catch((err: unknown) => {
          if (!signal.aborted) setError(message(err, "Couldn't load connections"));
        })
        .finally(done);
    },
    [types, fetchNeighbors, track],
  );

  const start = useCallback(
    (game: GameSummary) => {
      reset();
      setWeb(startWeb(game));
      load(game.id);
    },
    [reset, load],
  );

  const open = useCallback(
    (id: number) => {
      if (!web || !web.nodes.has(id)) return;
      setWeb((w) => (w ? focusOn(w, id) : w));
      if (!web.expanded.includes(id) && !pending.has(id)) load(id);
    },
    [web, pending, load],
  );

  const replayWeb = useCallback(
    (root: GameSummary | number, plan: readonly number[], focus: number, nextTypes: readonly EdgeType[]) => {
      reset();
      const rootId = typeof root === "number" ? root : root.id;
      const steps = plan.length > 0 ? plan : [rootId];
      // Same web, new filters: keep it on screen until the rebuilt one is ready.
      // A different web (e.g. from a link): show its starting game right away if we know it.
      setWeb((w) => (w && w.root === rootId ? w : typeof root === "number" ? null : startWeb(root)));
      const { signal, done } = track(steps);

      // Every expansion's neighbors are fetched at once, in parallel, then replayed in order.
      const summary = typeof root === "number" ? fetchGame(root, signal) : Promise.resolve(root);
      const pages = Promise.all(
        steps.map((id) =>
          fetchNeighbors(id, nextTypes, NEIGHBOR_FETCH, signal).then((p) => [id, p.neighbors] as const),
        ),
      );
      Promise.all([summary, pages])
        .then(([rootGame, entries]) => {
          if (signal.aborted) return;
          const { id, display_name, year, cover_url } = rootGame;
          const map = new Map<number, readonly Neighbor[]>(entries);
          setWeb(replay({ id, display_name, year, cover_url }, steps, map, focus));
        })
        .catch((err: unknown) => {
          if (!signal.aborted) setError(message(err, "Couldn't rebuild this web"));
        })
        .finally(done);
    },
    [reset, track, fetchNeighbors, fetchGame],
  );

  const restore = useCallback(
    (saved: WebState | null) => {
      reset();
      setWeb(saved);
    },
    [reset],
  );

  return { web, pending, error, start, open, replayWeb, restore };
}
