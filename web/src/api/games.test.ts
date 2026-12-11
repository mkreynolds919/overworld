import { describe, expect, it, vi } from "vitest";
import { makeApi } from "./games";
import type { GetJson } from "./http";

function setup() {
  const getJson = vi.fn<GetJson>(async () => undefined as never);
  return { getJson, api: makeApi(getJson as unknown as GetJson) };
}

describe("api", () => {
  it("asks for neighbors with the enabled types and a limit", async () => {
    const { getJson, api } = setup();
    await api.neighbors(42, ["developer"], 8);
    expect(getJson).toHaveBeenCalledWith("/games/42/neighbors", { types: ["developer"], limit: 8 }, undefined);
  });

  it("asks for three recommendations by default, with no weights", async () => {
    const { getJson, api } = setup();
    await api.recommendations(42);
    expect(getJson).toHaveBeenCalledWith("/games/42/recommendations", { k: 3 }, undefined);
  });

  it("builds the explain path from both ids", async () => {
    const { getJson, api } = setup();
    await api.explain(1, 2);
    expect(getJson).toHaveBeenCalledWith("/games/1/explain/2", {}, undefined);
  });

  it("passes the abort signal through", async () => {
    const { getJson, api } = setup();
    const signal = new AbortController().signal;
    await api.search("zelda", 5, signal);
    expect(getJson).toHaveBeenCalledWith("/games/search", { q: "zelda", limit: 5 }, signal);
  });
});