import { useEffect, useState } from "react";
import { api, type Api } from "../api/games";
import { ApiError } from "../api/http";
import type { GameSummary } from "../api/types";

export const MIN_QUERY = 2;
export const SEARCH_LIMIT = 8;

export type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; results: GameSummary[] }
  | { status: "error"; message: string };

const IDLE: SearchState = { status: "idle" };

export function useGameSearch(
  query: string,
  search: Api["search"] = api.search,
  delay = 250,
): SearchState {
  const [state, setState] = useState<SearchState>(IDLE);
  const q = query.trim();
  const tooShort = q.length < MIN_QUERY;

  useEffect(() => {
    if (tooShort) return;
    const controller = new AbortController();

    const timer = setTimeout(() => {
      setState({ status: "loading" });
      search(q, SEARCH_LIMIT, controller.signal)
        .then((results) => {
          if (!controller.signal.aborted) setState({ status: "done", results });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const offline = err instanceof ApiError && err.status === 0;
          setState({ status: "error", message: offline ? "Can't reach the server" : "Search failed" });
        });
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, tooShort, search, delay]);

  return tooShort ? IDLE : state;
}