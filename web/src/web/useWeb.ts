import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Api } from "../api/games";
import { ApiError } from "../api/http";
import type { EdgeType, GameSummary } from "../api/types";
import { NEIGHBOR_FETCH, expand, focusOn, startWeb, type WebState } from "./model";

export interface UseWeb {
  web: WebState | null;
  pending: ReadonlySet<number>;
  error: string | null;
  start: (game: GameSummary) => void;
  open: (id: number) => void;
}

export function useWeb(
  types: readonly EdgeType[],
  fetchNeighbors: Api["neighbors"] = api.neighbors,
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

  const load = useCallback(
    (id: number) => {
      const controller = new AbortController();
      inFlight.current.add(controller);
      setPending((p) => new Set(p).add(id));
      setError(null);

      fetchNeighbors(id, types, NEIGHBOR_FETCH, controller.signal)
        .then((page) => {
          if (controller.signal.aborted) return;
          setWeb((w) => (w ? { ...expand(w, id, page.neighbors), focus: w.focus } : w));
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const offline = err instanceof ApiError && err.status === 0;
          setError(offline ? "Can't reach the server" : "Couldn't load connections");
        })
        .finally(() => {
          inFlight.current.delete(controller);
          if (controller.signal.aborted) return;
          setPending((p) => {
            const next = new Set(p);
            next.delete(id);
            return next;
          });
        });
    },
    [types, fetchNeighbors],
  );

  const start = useCallback(
    (game: GameSummary) => {
      for (const c of inFlight.current) c.abort();
      inFlight.current.clear();
      setPending(new Set());
      setError(null);
      setWeb(startWeb(game));
      load(game.id);
    },
    [load],
  );

  const open = useCallback(
    (id: number) => {
      if (!web || !web.nodes.has(id)) return;
      setWeb((w) => (w ? focusOn(w, id) : w));
      if (!web.expanded.includes(id) && !pending.has(id)) load(id);
    },
    [web, pending, load],
  );

  return { web, pending, error, start, open };
}