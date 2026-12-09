import { describe, expect, it } from "vitest";
import type { GameSummary, Neighbor } from "../api/types";
import { abbreviate, dominantType, edgeWidth, nodeKinds, seedPositions, wrapLabel } from "./geometry";
import { expand, startWeb } from "./model";

const game = (id: number): GameSummary => ({ id, display_name: `G${id}`, year: null, cover_url: null });

describe("dominantType", () => {
  it("picks the heaviest type and ignores zeros", () => {
    expect(dominantType({ series: 0.2, developer: 0.5 })).toBe("developer");
    expect(dominantType({ content: 0 })).toBeNull();
  });

  it("breaks ties toward series, then developer", () => {
    expect(dominantType({ content: 1, developer: 1 })).toBe("developer");
  });
});

describe("nodeKinds", () => {
  it("colors each game by its strongest connection", () => {
    const ns: Neighbor[] = [
      { ...game(2), weight: 3, edges: { series: 3 } },
      { ...game(3), weight: 1, edges: { content: 1 } },
    ];
    const kinds = nodeKinds(expand(startWeb(game(1)), 1, ns));
    expect(kinds.get(1)).toBe("series");
    expect(kinds.get(3)).toBe("content");
  });
});

describe("seedPositions", () => {
  it("rings the root evenly", () => {
    const spots = seedPositions({ x: 0, y: 0 }, 4, 100);
    expect(spots[0].x).toBeCloseTo(0);
    expect(spots[0].y).toBeCloseTo(-100);
    expect(spots[2].y).toBeCloseTo(100);
  });

  it("fans away from the root for other games", () => {
    const spots = seedPositions({ x: 200, y: 0 }, 3, 100);
    for (const s of spots) expect(s.x).toBeGreaterThan(200);
  });
});

describe("edgeWidth", () => {
  it("runs from 2 to 7 px", () => {
    expect(edgeWidth(0, 4)).toBe(2);
    expect(edgeWidth(4, 4)).toBe(7);
  });
});

describe("abbreviate", () => {
  it("keeps numerals and skips small words", () => {
    expect(abbreviate("Kingdom Hearts II")).toBe("KHII");
    expect(abbreviate("The Legend of Zelda")).toBe("TLZ");
    expect(abbreviate("Final Fantasy VII")).toBe("FFVII");
    expect(abbreviate("Kingdom Hearts Birth by Sleep")).toBe("KHBBS");
  });
});

describe("wrapLabel", () => {
  it("keeps short names on one line", () => {
    expect(wrapLabel("Final Fantasy X")).toEqual(["Final Fantasy X"]);
  });

  it("breaks between words", () => {
    expect(wrapLabel("Kingdom Hearts Birth by Sleep")).toEqual(["Kingdom Hearts", "Birth by Sleep"]);
  });

  it("adds an ellipsis when the name needs more lines", () => {
    expect(wrapLabel("The Legend of Zelda: Breath of the Wild Master Edition", 18, 2)).toEqual([
      "The Legend of",
      "Zelda: Breath of…",
    ]);
  });

  it("hard-breaks a word longer than a line", () => {
    expect(wrapLabel("Supercalifragilisticexpialidocious", 10, 3)).toEqual([
      "Supercalif",
      "ragilistic",
      "expialido…",
    ]);
  });
});
