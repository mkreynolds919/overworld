import { describe, expect, it, vi } from "vitest";
import { ApiError, makeGetJson } from "./http";

const BASE = "http://api.test";

function respond(res: Response) {
    return vi.fn<typeof fetch>(async () => res);
}

function json(status: number, body: unknown, statusText = "") {
  return new Response(JSON.stringify(body), { status, statusText });
}

describe("getJson", () => {
  it("builds the URL and skips undefined params", async () => {
    const fetchFn = respond(json(200, []));
    await makeGetJson(BASE, fetchFn)("/games/search", { q: "kingdom hearts", limit: 5, page: undefined });
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/games/search?q=kingdom+hearts&limit=5");
  });

  it("keeps a base path like an API Gateway stage", async () => {
    const fetchFn = respond(json(200, {}));
    await makeGetJson("https://x.example/prod/", fetchFn)("/health");
    expect(String(fetchFn.mock.calls[0][0])).toBe("https://x.example/prod/health");
  });

  it("returns the parsed body on success", async () => {
    const body = await makeGetJson(BASE, respond(json(200, { status: "ok" })))("/health");
    expect(body).toEqual({ status: "ok" });
  });

  it("turns a string detail into ApiError", async () => {
    const getJson = makeGetJson(BASE, respond(json(404, { detail: "Game not found" })));
    await expect(getJson("/games/1")).rejects.toMatchObject({ status: 404, detail: "Game not found" });
  });

  it("stringifies a validation-error detail", async () => {
    const getJson = makeGetJson(BASE, respond(json(422, { detail: [{ msg: "bad" }] })));
    await expect(getJson("/games/search")).rejects.toMatchObject({ status: 422, detail: '[{"msg":"bad"}]' });
  });

  it("falls back to status text for non-JSON errors", async () => {
    const res = new Response("<html>oops</html>", { status: 502, statusText: "Bad Gateway" });
    const getJson = makeGetJson(BASE, respond(res));
    await expect(getJson("/health")).rejects.toMatchObject({ status: 502, detail: "Bad Gateway" });
  });

  it("maps a network failure to status 0", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const err = await makeGetJson(BASE, fetchFn)("/health").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(0);
  });

  it("rethrows aborts untouched", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchFn = vi.fn(async () => {
      throw new DOMException("Aborted", "AbortError");
    });
    const err = await makeGetJson(BASE, fetchFn)("/health", {}, controller.signal).catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(ApiError);
    expect((err as Error).name).toBe("AbortError");
  });

  it("repeats the key for list params", async () => {
    const fetchFn = respond(json(200, {}));
    await makeGetJson(BASE, fetchFn)("/games/1/neighbors", { types: ["series", "developer"] });
    expect(String(fetchFn.mock.calls[0][0])).toBe(
        "http://api.test/games/1/neighbors?types=series&types=developer",
    );
    });
});

