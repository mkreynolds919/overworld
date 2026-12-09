import { describe, expect, it } from "vitest";
import { coverAt } from "./covers";

describe("coverAt", () => {
  it("swaps the size segment", () => {
    expect(coverAt("https://images.igdb.com/igdb/image/upload/t_thumb/co1abc.jpg", "cover_big_2x")).toBe(
      "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1abc.jpg",
    );
  });

  it("adds https to protocol-relative URLs", () => {
    expect(coverAt("//images.igdb.com/igdb/image/upload/t_cover_big/co1abc.jpg", "cover_small")).toBe(
      "https://images.igdb.com/igdb/image/upload/t_cover_small/co1abc.jpg",
    );
  });

  it("leaves URLs without a size segment alone, and passes null through", () => {
    expect(coverAt("https://example.com/cover.jpg", "cover_big")).toBe("https://example.com/cover.jpg");
    expect(coverAt(null, "cover_big")).toBeNull();
  });
});
