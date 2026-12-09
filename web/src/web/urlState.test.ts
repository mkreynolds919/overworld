import { describe, expect, it } from "vitest";
import { fromSearch, toSearch } from "./urlState";

describe("toSearch / fromSearch", () => {
  it("round-trips a web", () => {
    const loc = { root: 1, open: [1, 2, 5], focus: 5, types: ["series" as const, "developer" as const] };
    expect(fromSearch(toSearch(loc))).toEqual(loc);
  });

  it("leaves defaults out of the URL", () => {
    expect(toSearch({ root: 7, open: [], focus: 7, types: ["series", "developer", "content"] })).toBe("?game=7");
  });

  it("returns null without a valid starting game", () => {
    expect(fromSearch("")).toBeNull();
    expect(fromSearch("?game=abc")).toBeNull();
    expect(fromSearch("?game=-3")).toBeNull();
  });

  it("drops malformed parts instead of trusting them", () => {
    expect(fromSearch("?game=1&open=2.x.2.0.3&focus=nope&by=series.bogus")).toEqual({
      root: 1,
      open: [2, 3],
      focus: 1,
      types: ["series"],
    });
  });

  it("falls back to every type when none are valid", () => {
    expect(fromSearch("?game=1&by=nothing")?.types).toEqual(["series", "developer", "content"]);
  });
});
