import type { EdgeType, GameSummary, Neighbor } from "../api/types";

export const NEW_PER_EXPAND = 8;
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

  for (const n of neighbors) {
    if (n.id === id) continue;
    if (!nodes.has(n.id)) {
      if (added >= maxNew) continue;
      nodes.set(n.id, toSummary(n));
      added++;
    }
    const key = edgeKey(id, n.id);
    if (!edges.has(key)) {
      edges.set(key, { key, a: Math.min(id, n.id), b: Math.max(id, n.id), weight: n.weight, edges: n.edges });
    }
  }

  return { ...web, nodes, edges, focus: id, expanded: [...web.expanded, id] };
}