import type { EdgeType } from "../api/types";
import type { WebState } from "./model";

export interface Point {
  x: number;
  y: number;
}

const TYPE_ORDER: readonly EdgeType[] = ["series", "developer", "content"];

/** The edge type contributing the most weight; ties go to the stronger kind of link. */
export function dominantType(edges: Partial<Record<EdgeType, number>>): EdgeType | null {
  let best: EdgeType | null = null;
  for (const type of TYPE_ORDER) {
    const w = edges[type] ?? 0;
    if (w > 0 && (best === null || w > (edges[best] ?? 0))) best = type;
  }
  return best;
}

/** A node takes the color of its strongest connection in the web. */
export function nodeKinds(web: WebState): Map<number, EdgeType> {
  const strongest = new Map<number, { weight: number; type: EdgeType }>();
  for (const edge of web.edges.values()) {
    const type = dominantType(edge.edges);
    if (!type) continue;
    for (const id of [edge.a, edge.b]) {
      const current = strongest.get(id);
      if (!current || edge.weight > current.weight) strongest.set(id, { weight: edge.weight, type });
    }
  }
  return new Map([...strongest].map(([id, s]) => [id, s.type]));
}

/**
 * Starting spots for new nodes around the game they came from: a full ring around the
 * root, otherwise a fan pointing away from the root so the web grows outward.
 */
export function seedPositions(parent: Point, count: number, radius = 150): Point[] {
  if (count <= 0) return [];
  const atOrigin = Math.hypot(parent.x, parent.y) < 1;
  const angles: number[] = [];
  if (atOrigin) {
    for (let i = 0; i < count; i++) angles.push(-Math.PI / 2 + (2 * Math.PI * i) / count);
  } else {
    const base = Math.atan2(parent.y, parent.x);
    const spread = Math.min(Math.PI * 1.2, count * 0.45);
    for (let i = 0; i < count; i++) angles.push(base - spread / 2 + (spread * (i + 0.5)) / count);
  }
  return angles.map((a) => ({ x: parent.x + radius * Math.cos(a), y: parent.y + radius * Math.sin(a) }));
}

/** Line thickness: square root so a few very strong edges don't dwarf the rest. */
export function edgeWidth(weight: number, maxWeight: number): number {
  if (maxWeight <= 0) return 2;
  return 2 + 5 * Math.sqrt(Math.min(weight, maxWeight) / maxWeight);
}

const SMALL_WORDS = new Set(["of", "the", "and", "a", "an", "to", "in", "on"]);
const NUMERAL = /^(\d+|[IVX]+)$/;

/** Short label inside a node until cover art replaces it: "Final Fantasy VII" -> "FFVII". */
export function abbreviate(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const kept = words.filter((w, i) => i === 0 || !SMALL_WORDS.has(w.toLowerCase()));
  const parts = kept.map((w) => (NUMERAL.test(w) ? w : w[0].toUpperCase()));
  return parts.join("").slice(0, 5) || "?";
}

/**
 * Splits a name into short lines for a node label (SVG text doesn't wrap by itself).
 * Breaks between words, hard-breaks a word longer than a line, and ends with "…" if
 * the name needs more than maxLines.
 */
export function wrapLabel(text: string, maxChars = 18, maxLines = 2): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    while (current.length > maxChars) {
      lines.push(current.slice(0, maxChars));
      current = current.slice(maxChars);
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = `${(last.length >= maxChars ? last.slice(0, maxChars - 1) : last).trimEnd()}…`;
  return kept;
}
