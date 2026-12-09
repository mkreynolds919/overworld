import type { EdgeType, GameSummary, Neighbor } from "../api/types";

export const NEW_PER_EXPAND = 5;
export const NEIGHBOR_FETCH = 25;

export interface WebEdge {
  key: string;
  a: number;
  b: number;
  weight: number;
  edges: Partial<Record<EdgeType, number>>;
}

export interface WebState {
  root: number;
  focus: number;
  nodes: ReadonlyMap<number, GameSummary>;
  edges: ReadonlyMap<string, WebEdge>;
  expanded: readonly number[];
}

export function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function toSummary({ id, display_name, year, cover_url }: Neighbor): GameSummary {
  return { id, display_name, year, cover_url };
}

export function startWeb(root: GameSummary): WebState {
  return { root: root.id, focus: root.id, nodes: new Map([[root.id, root]]), edges: new Map(), expanded: [] };
}

export function focusOn(web: WebState, id: number): WebState {
  return web.nodes.has(id) ? { ...web, focus: id } : web;
}

export function expand(
  web: WebState,
  id: number,
  neighbors: readonly Neighbor[],
  maxNew = NEW_PER_EXPAND,
): WebState {
  if (!web.nodes.has(id)) return web;
  if (web.expanded.includes(id)) return focusOn(web, id);

  const nodes = new Map(web.nodes);
  const edges = new Map(web.edges);
  let added = 0;

  // Only games new to the web are added, each with the one edge that brought it in,
  // so the web stays a tree: no lines crossing back to games already on screen.
  for (const n of neighbors) {
    if (added >= maxNew) break;
    if (n.id === id || nodes.has(n.id)) continue;
    nodes.set(n.id, toSummary(n));
    const key = edgeKey(id, n.id);
    edges.set(key, { key, a: Math.min(id, n.id), b: Math.max(id, n.id), weight: n.weight, edges: n.edges });
    added++;
  }

  return { ...web, nodes, edges, focus: id, expanded: [...web.expanded, id] };
}

/**
 * Rebuilds a web from its starting game and the order games were expanded in, using
 * freshly fetched neighbors. Used when filters change (same games, new connections)
 * and when opening a shared link. Games that no longer appear are skipped, and focus
 * falls back to the root if the focused game is gone.
 */
export function replay(
  root: GameSummary,
  plan: readonly number[],
  pages: ReadonlyMap<number, readonly Neighbor[]>,
  focus: number,
): WebState {
  let web = startWeb(root);
  for (const id of plan) {
    const neighbors = pages.get(id);
    if (neighbors && web.nodes.has(id)) web = expand(web, id, neighbors);
  }
  return { ...web, focus: web.nodes.has(focus) ? focus : root.id };
}
