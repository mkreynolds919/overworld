import { describe, expect, it } from "vitest";
import type { GameSummary, Neighbor } from "../api/types";
import { edgeKey, expand, focusOn, startWeb } from "./model";

const game = (id: number): GameSummary => ({ id, display_name: `G${id}`, year: null, cover_url: null });
const nb = (id: number, weight = 1): Neighbor => ({ ...game(id), weight, edges: { series: weight } });

describe("edgeKey", () => {
  it("is the same in both directions", () => {
    expect(edgeKey(7, 3)).toBe("3-7");
    expect(edgeKey(3, 7)).toBe("3-7");
  });
});

describe("startWeb", () => {
  it("contains only the root, focused and unexpanded", () => {
    const web = startWeb(game(1));
    expect([...web.nodes.keys()]).toEqual([1]);
    expect(web.edges.size).toBe(0);
    expect(web.focus).toBe(1);
    expect(web.expanded).toEqual([]);
  });
});

describe("expand", () => {
  it("adds up to maxNew new games with edges, then focuses and marks expanded", () => {
    const web = expand(startWeb(game(1)), 1, [nb(2), nb(3), nb(4)], 2);
    expect([...web.nodes.keys()]).toEqual([1, 2, 3]);
    expect([...web.edges.keys()]).toEqual(["1-2", "1-3"]);
    expect(web.focus).toBe(1);
    expect(web.expanded).toEqual([1]);
  });

  it("links to games already on screen without using a slot", () => {
    let web = expand(startWeb(game(1)), 1, [nb(2), nb(3)], 8);
    web = expand(web, 2, [nb(3), nb(4), nb(5)], 1);
    expect(web.edges.has("2-3")).toBe(true);
    expect(web.nodes.has(4)).toBe(true);
    expect(web.nodes.has(5)).toBe(false);
  });

  it("only refocuses a game that was already expanded", () => {
    const once = expand(startWeb(game(1)), 1, [nb(2)], 8);
    const moved = focusOn(once, 2);
    const again = expand(moved, 1, [nb(9)], 8);
    expect(again.nodes.has(9)).toBe(false);
    expect(again.focus).toBe(1);
  });

  it("ignores games that aren't in the web", () => {
    const web = startWeb(game(1));
    expect(expand(web, 99, [nb(2)])).toBe(web);
  });

  it("keeps relationship data on edges, not nodes", () => {
    const web = expand(startWeb(game(1)), 1, [nb(2, 0.7)], 8);
    expect(web.nodes.get(2)).toEqual(game(2));
    expect(web.edges.get("1-2")).toMatchObject({ a: 1, b: 2, weight: 0.7 });
  });

  it("never changes the web it was given", () => {
    const before = startWeb(game(1));
    expand(before, 1, [nb(2)], 8);
    expect(before.nodes.size).toBe(1);
    expect(before.expanded).toEqual([]);
  });
});