import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { useEffect, useRef, useState } from "react";
import type { WebState } from "./model";
import { seedPositions, type Point } from "./geometry";

interface SimNode extends SimulationNodeDatum {
  id: number;
}

type SimLink = SimulationLinkDatum<SimNode> & { weight: number };

const EMPTY: ReadonlyMap<number, Point> = new Map();

/**
 * Positions for every game in the web, from a d3-force simulation that keeps running
 * across expansions: existing games keep their spots, new ones start beside the game
 * they came from, and the simulation stops by itself once the layout settles.
 */
export function useForceLayout(
  web: WebState | null,
  /** Saved positions to start a web from, so going back shows it the way it was. */
  seed: ReadonlyMap<number, Point> | null = null,
): ReadonlyMap<number, Point> {
  const [positions, setPositions] = useState<ReadonlyMap<number, Point>>(EMPTY);
  const simRef = useRef<Simulation<SimNode, SimLink> | null>(null);
  const nodesRef = useRef(new Map<number, SimNode>());
  const rootRef = useRef<number | null>(null);

  useEffect(() => {
    const sim = forceSimulation<SimNode, SimLink>()
      .force("charge", forceManyBody<SimNode>().strength(-520).distanceMax(600))
      .force("collide", forceCollide<SimNode>(70))
      .alphaDecay(0.035)
      .stop();
    simRef.current = sim;
    return () => {
      sim.stop();
    };
  }, []);

  // Only the games and edges matter here, not focus: clicking a game swaps the web
  // object but keeps these two maps, so the layout doesn't jolt on every click.
  const webNodes = web?.nodes;
  const webEdges = web?.edges;
  const root = web?.root;

  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    const known = nodesRef.current;

    if (!webNodes || !webEdges || root === undefined) {
      sim.stop();
      known.clear();
      rootRef.current = null;
      return;
    }

    // A new web starts from scratch, or from saved positions when one is being restored.
    let restored = false;
    if (rootRef.current !== root) {
      known.clear();
      rootRef.current = root;
      if (seed) {
        for (const id of webNodes.keys()) {
          const p = seed.get(id);
          if (p) known.set(id, id === root ? { id, x: 0, y: 0, fx: 0, fy: 0 } : { id, x: p.x, y: p.y });
        }
        restored = known.size === webNodes.size;
      }
    }

    for (const id of [...known.keys()]) {
      if (!webNodes.has(id)) known.delete(id);
    }

    // Seed new games next to an already-placed game they're connected to.
    const byParent = new Map<number, number[]>();
    for (const id of webNodes.keys()) {
      if (known.has(id)) continue;
      if (id === root) {
        known.set(id, { id, x: 0, y: 0, fx: 0, fy: 0 });
        continue;
      }
      let parent: number | null = null;
      for (const edge of webEdges.values()) {
        const other = edge.a === id ? edge.b : edge.b === id ? edge.a : null;
        if (other !== null && known.has(other)) {
          parent = other;
          break;
        }
      }
      const key = parent ?? root;
      byParent.set(key, [...(byParent.get(key) ?? []), id]);
    }
    for (const [parentId, children] of byParent) {
      const p = known.get(parentId) ?? { x: 0, y: 0 };
      const spots = seedPositions({ x: p.x ?? 0, y: p.y ?? 0 }, children.length);
      children.forEach((id, i) => known.set(id, { id, ...spots[i] }));
    }

    const nodes = [...known.values()];
    const maxWeight = Math.max(1e-9, ...[...webEdges.values()].map((e) => e.weight));
    const links: SimLink[] = [...webEdges.values()].map((e) => ({ source: e.a, target: e.b, weight: e.weight }));

    sim
      .nodes(nodes)
      .force(
        "link",
        forceLink<SimNode, SimLink>(links)
          .id((d) => d.id)
          .distance((l) => 120 + 70 * (1 - l.weight / maxWeight))
          .strength(0.6),
      )
      .on("tick", () => {
        setPositions(new Map(nodes.map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0 }])));
      })
      .alpha(restored ? 0.05 : 0.9)
      .restart();
  }, [webNodes, webEdges, root, seed]);

  return web ? positions : EMPTY;
}
