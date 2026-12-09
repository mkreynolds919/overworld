// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Api } from "../api/games";
import { ApiError } from "../api/http";
import type { EdgeType, GameSummary, NeighborPage } from "../api/types";
import { NEIGHBOR_FETCH } from "./model";
import { useWeb } from "./useWeb";

const TYPES: readonly EdgeType[] = ["series", "developer", "content"];
const game = (id: number): GameSummary => ({ id, display_name: `G${id}`, year: null, cover_url: null });
const page = (...ids: number[]): NeighborPage => ({
  total: ids.length,
  offset: 0,
  neighbors: ids.map((id) => ({ ...game(id), weight: 1, edges: { series: 1 } })),
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup() {
  const calls: ReturnType<typeof deferred<NeighborPage>>[] = [];
  const fetchNeighbors = vi.fn<Api["neighbors"]>(() => {
    const d = deferred<NeighborPage>();
    calls.push(d);
    return d.promise;
  });
  const { result } = renderHook(() => useWeb(TYPES, fetchNeighbors));
  return { result, fetchNeighbors, calls };
}

const ids = (web: { nodes: ReadonlyMap<number, unknown> } | null) => [...(web?.nodes.keys() ?? [])];

describe("useWeb", () => {
  it("shows the root at once, then expands it when neighbors arrive", async () => {
    const { result, fetchNeighbors, calls } = setup();
    act(() => result.current.start(game(1)));
    expect(ids(result.current.web)).toEqual([1]);
    expect(result.current.pending.has(1)).toBe(true);
    expect(fetchNeighbors).toHaveBeenCalledWith(1, TYPES, NEIGHBOR_FETCH, expect.any(AbortSignal));

    await act(async () => calls[0].resolve(page(2, 3)));
    expect(ids(result.current.web)).toEqual([1, 2, 3]);
    expect(result.current.pending.size).toBe(0);
  });

  it("keeps focus where the user clicked last", async () => {
    const { result, calls } = setup();
    act(() => result.current.start(game(1)));
    await act(async () => calls[0].resolve(page(2, 3)));

    act(() => result.current.open(2));
    act(() => result.current.open(3));
    expect(result.current.web?.focus).toBe(3);

    await act(async () => calls[1].resolve(page(4)));
    expect(result.current.web?.nodes.has(4)).toBe(true);
    expect(result.current.web?.focus).toBe(3);
  });

  it("only refocuses a game that's already expanded", async () => {
    const { result, fetchNeighbors, calls } = setup();
    act(() => result.current.start(game(1)));
    await act(async () => calls[0].resolve(page(2)));
    act(() => result.current.open(2));
    act(() => result.current.open(1));
    expect(fetchNeighbors).toHaveBeenCalledTimes(2);
    expect(result.current.web?.focus).toBe(1);
  });

  it("restarting cancels the old web's requests and ignores their results", async () => {
    const { result, fetchNeighbors, calls } = setup();
    act(() => result.current.start(game(1)));
    act(() => result.current.start(game(1)));
    expect(fetchNeighbors.mock.calls[0][3]?.aborted).toBe(true);

    await act(async () => calls[0].resolve(page(2)));
    expect(ids(result.current.web)).toEqual([1]);
  });

  it("reports a failed expansion and lets the user retry", async () => {
    const { result, fetchNeighbors, calls } = setup();
    act(() => result.current.start(game(1)));
    await act(async () => calls[0].reject(new ApiError(500, "boom")));
    expect(result.current.error).toBe("Couldn't load connections");
    expect(result.current.web?.expanded).toEqual([]);

    act(() => result.current.open(1));
    expect(fetchNeighbors).toHaveBeenCalledTimes(2);
  });
});