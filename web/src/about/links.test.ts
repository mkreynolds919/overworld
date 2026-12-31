import { describe, expect, it } from "vitest";
import { GITHUB_URL, LINKEDIN_URL } from "./links";

describe("About page links", () => {
  it("have been filled in", () => {
    for (const url of [LINKEDIN_URL, GITHUB_URL]) {
      expect(url).toMatch(/^https:\/\//);
      expect(url).not.toContain("YOUR-");
    }
  });
});
