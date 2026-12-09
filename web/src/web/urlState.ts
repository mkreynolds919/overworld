import type { EdgeType } from "../api/types";

export const ALL_TYPES: readonly EdgeType[] = ["series", "developer", "content"];

/** Everything needed to rebuild a web from the address bar. */
export interface WebLocation {
  root: number;
  open: number[];
  focus: number;
  types: EdgeType[];
}

const isId = (n: number) => Number.isInteger(n) && n > 0;
const ids = (raw: string | null) => (raw ?? "").split(".").map(Number).filter(isId);

export function toSearch(loc: WebLocation): string {
  const params = new URLSearchParams();
  params.set("game", String(loc.root));
  if (loc.open.length > 0) params.set("open", loc.open.join("."));
  if (loc.focus !== loc.root) params.set("focus", String(loc.focus));
  if (loc.types.length < ALL_TYPES.length) params.set("by", loc.types.join("."));
  return `?${params.toString()}`;
}

/** Reads a web back from a query string; anything malformed is dropped, not trusted. */
export function fromSearch(search: string): WebLocation | null {
  const params = new URLSearchParams(search);
  const root = Number(params.get("game"));
  if (!isId(root)) return null;

  const open = [...new Set(ids(params.get("open")))];
  const focus = Number(params.get("focus"));
  const by = (params.get("by") ?? "").split(".");
  const types = ALL_TYPES.filter((t) => by.includes(t));

  return {
    root,
    open,
    focus: isId(focus) ? focus : root,
    types: types.length > 0 ? types : [...ALL_TYPES],
  };
}
