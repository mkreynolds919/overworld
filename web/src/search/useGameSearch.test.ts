// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Api } from "../api/games";
import { ApiError } from "../api/http";
import type { GameSummary } from "../api/types";
import { useGameSearch } from "./useGameSearch";

const game = (id: number, name: string): GameSummary => ({ id, display_name: name, year: null, cover_url: null });
const ZELDA = [game(1, "Zelda")];
const KINGDOM = [game(2, "Kingdom Hearts")];

function setup(search: Api["search"], initial = "") {
  return renderHook(({ q }) => useGameSearch(q, search, 250), { initialProps: { q: initial } });
}

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useGameSearch", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("stays idle for short queries and never searches", async () => {
    const search = vi.fn<Api["search"]>(async () => ZELDA);
    const { result } = setup(search, "z");
    await wait(1000);
    expect(search).not.toHaveBeenCalled();
    expect(result.current).toEqual({ status: "idle" });
  });

  it("waits for typing to pause, then searches once", async () => {
    const search = vi.fn<Api["search"]>(async () => ZELDA);
    const { rerender, result } = setup(search, "ze");
    await wait(100);
    rerender({ q: "zel" });
    await wait(249);
    expect(search).not.toHaveBeenCalled();
    await wait(1);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0][0]).toBe("zel");
    expect(result.current).toEqual({ status: "done", results: ZELDA });
  });

  it("aborts the old request when the query changes", async () => {
    const search = vi.fn<Api["search"]>(() => new Promise(() => {}));
    const { rerender } = setup(search, "kin");
    await wait(250);
    rerender({ q: "king" });
    expect(search.mock.calls[0][2]?.aborted).toBe(true);
  });

  it("ignores a stale response that arrives late", async () => {
    let resolveFirst!: (r: GameSummary[]) => void;
    const search = vi
      .fn<Api["search"]>()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockImplementationOnce(async () => KINGDOM);
    const { rerender, result } = setup(search, "kin");
    await wait(250);
    rerender({ q: "kingdom" });
    await wait(250);
    await act(async () => resolveFirst(ZELDA));
    expect(result.current).toEqual({ status: "done", results: KINGDOM });
  });

  it("reports when the server can't be reached", async () => {
    const search = vi.fn<Api["search"]>(async () => {
      throw new ApiError(0, "Network error");
    });
    const { result } = setup(search, "zelda");
    await wait(250);
    expect(result.current).toEqual({ status: "error", message: "Can't reach the server" });
  });
});