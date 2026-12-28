import { describe, expect, it } from "vitest";
import { PEEK_PX, nearestSnap, nextSnap, settleSnap, snapHeights, swipeMovesSheet } from "./sheet";

describe("sheet", () => {
  it("sizes the resting heights from the container", () => {
    expect(snapHeights(700)).toEqual({ peek: PEEK_PX, half: 364, full: 688 });
  });

  it("never makes half or full shorter than peek on tiny screens", () => {
    const h = snapHeights(100);
    expect(h.half).toBeGreaterThanOrEqual(PEEK_PX);
    expect(h.full).toBeGreaterThanOrEqual(PEEK_PX);
  });

  it("settles a drag at the nearest height", () => {
    const h = snapHeights(700);
    expect(nearestSnap(150, h)).toBe("peek");
    expect(nearestSnap(400, h)).toBe("half");
    expect(nearestSnap(600, h)).toBe("full");
  });

  it("cycles peek, half, full on tap", () => {
    expect(nextSnap("peek")).toBe("half");
    expect(nextSnap("half")).toBe("full");
    expect(nextSnap("full")).toBe("peek");
  });

  it("settles a slow release at the nearest height", () => {
    const h = snapHeights(700);
    expect(settleSnap("full", 400, -0.1, h)).toBe("half");
  });

  it("moves one height per flick, from where the drag started", () => {
    const h = snapHeights(700);
    expect(settleSnap("full", 650, -1.2, h)).toBe("half");
    expect(settleSnap("peek", 160, 1.2, h)).toBe("half");
    expect(settleSnap("peek", 140, -1.2, h)).toBe("peek");
    expect(settleSnap("full", 680, 1.2, h)).toBe("full");
  });

  it("lets content scroll at full height unless pulling down from the top", () => {
    expect(swipeMovesSheet("half", 30, 0)).toBe(true);
    expect(swipeMovesSheet("peek", -30, 0)).toBe(true);
    expect(swipeMovesSheet("full", -30, 0)).toBe(true);
    expect(swipeMovesSheet("full", -30, 120)).toBe(false);
    expect(swipeMovesSheet("full", 30, 0)).toBe(false);
  });
});
