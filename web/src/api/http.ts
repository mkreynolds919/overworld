export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(`API ${status}: ${detail}`);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

type Scalar = string | number | boolean;

export type Params = Record<string, Scalar | readonly Scalar[] | undefined>;

export type GetJson = <T>(path: string, params?: Params, signal?: AbortSignal) => Promise<T>;

async function readDetail(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json();
    if (typeof body === "object" && body !== null && "detail" in body) {
      return typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    }
  } catch {
    // body wasn't JSON (e.g. an HTML error page from a proxy)
  }
  return res.statusText || "Request failed";
}

export function makeGetJson(baseUrl: string, fetchFn: typeof fetch = fetch): GetJson {
  const base = baseUrl.replace(/\/+$/, "");

  return async function getJson<T>(path: string, params: Params = {}, signal?: AbortSignal) {
    const url = new URL(base + path);
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }

    let res: Response;
    try {
      res = await fetchFn(url, { signal });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw new ApiError(0, "Network error: could not reach the API");
    }

    if (!res.ok) throw new ApiError(res.status, await readDetail(res));
    return (await res.json()) as T;
  };
}