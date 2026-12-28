import { getJson as defaultGetJson } from "./config";
import type { GetJson } from "./http";
import type {
  EdgeType,
  Explanation,
  GameDetail,
  GameSummary,
  Health,
  NeighborPage,
  Recommendation,
} from "./types";

export function makeApi(getJson: GetJson) {
  return {
    health: (signal?: AbortSignal) => getJson<Health>("/health", {}, signal),

    search: (q: string, limit = 10, signal?: AbortSignal) =>
      getJson<GameSummary[]>("/games/search", { q, limit }, signal),

    random: (signal?: AbortSignal) => getJson<GameSummary>("/games/random", {}, signal),

    featured: (limit = 24, signal?: AbortSignal) =>
      getJson<GameSummary[]>("/games/featured", { limit }, signal),

    game: (id: number, signal?: AbortSignal) => getJson<GameDetail>(`/games/${id}`, {}, signal),

    neighbors: (id: number, types: readonly EdgeType[], limit: number, signal?: AbortSignal) =>
      getJson<NeighborPage>(`/games/${id}/neighbors`, { types, limit }, signal),

    recommendations: (id: number, k = 3, signal?: AbortSignal) =>
      getJson<Recommendation[]>(`/games/${id}/recommendations`, { k }, signal),

    explain: (id: number, otherId: number, signal?: AbortSignal) =>
      getJson<Explanation>(`/games/${id}/explain/${otherId}`, {}, signal),
  };
}

export type Api = ReturnType<typeof makeApi>;

export const api = makeApi(defaultGetJson);
