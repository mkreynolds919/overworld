import { describe, expect, it } from "vitest";
import { MAX_SPEED, clampSpeed, relaxVelocity, wrapPosition } from "./marquee";

describe("wrapPosition", () => {
  it("leaves positions inside the loop alone", () => {
    expect(wrapPosition(120, 1000)).toBe(120);
  });

  it("jumps back one copy past the end", () => {
    expect(wrapPosition(1030, 1000)).toBe(30);
  });

  it("jumps forward one copy before the start (thrown backwards)", () => {
    expect(wrapPosition(-40, 1000)).toBe(960);
  });

  it("does nothing before the strip has a width", () => {
    expect(wrapPosition(50, 0)).toBe(50);
  });
});

describe("relaxVelocity", () => {
  it("stays at the target once it's there", () => {
    expect(relaxVelocity(28, 28, 0.016)).toBe(28);
  });

  it("closes about 63% of the gap in one time constant", () => {
    expect(relaxVelocity(1028, 28, 0.7, 0.7)).toBeCloseTo(28 + 1000 * Math.exp(-1), 6);
  });

  it("brings a backwards throw around to drifting forward again", () => {
    let v = -2000;
    for (let i = 0; i < 600; i++) v = relaxVelocity(v, 28, 1 / 60);
    expect(v).toBeGreaterThan(27);
  });
});

describe("clampSpeed", () => {
  it("caps throws in both directions", () => {
    expect(clampSpeed(99999)).toBe(MAX_SPEED);
    expect(clampSpeed(-99999)).toBe(-MAX_SPEED);
    expect(clampSpeed(300)).toBe(300);
  });
});
