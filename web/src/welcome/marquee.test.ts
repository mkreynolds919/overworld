import { describe, expect, it } from "vitest";
import { wrapPosition } from "./marquee";

describe("wrapPosition", () => {
  it("leaves positions inside the loop alone", () => {
    expect(wrapPosition(120, 1000)).toBe(120);
  });

  it("jumps back one copy past the end", () => {
    expect(wrapPosition(1030, 1000)).toBe(30);
  });

  it("jumps forward one copy before the start (scrolling backwards)", () => {
    expect(wrapPosition(-40, 1000)).toBe(960);
  });

  it("does nothing before the strip has a width", () => {
    expect(wrapPosition(50, 0)).toBe(50);
  });
});
