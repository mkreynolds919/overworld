import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { EdgeType } from "../api/types";
import { abbreviate, dominantType, edgeWidth, nodeKinds, truncate, type Point } from "./geometry";
import type { WebState } from "./model";
import "./WebCanvas.css";

interface Props {
  web: WebState;
  positions: ReadonlyMap<number, Point>;
  pending: ReadonlySet<number>;
  selectedEdge: string | null;
  onOpen: (id: number) => void;
  onSelectEdge: (key: string | null) => void;
}

const TYPES: readonly EdgeType[] = ["series", "developer", "content"];
const NODE_R = 28;
const FOCUS_R = 40;
const FAR_ZOOM = 0.55;

function activate(e: KeyboardEvent, action: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    action();
  }
}

export function WebCanvas({ web, positions, pending, selectedEdge, onOpen, onSelectEdge }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);

  // Pan and zoom: d3-zoom listens on the <svg>; React draws with the transform it reports.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 2.5])
      .on("zoom", (event: { transform: ZoomTransform }) => setView(event.transform));
    const selection = select(svg);
    selection.call(behavior).on("dblclick.zoom", null);
    zoomRef.current = behavior;
    return () => {
      selection.on(".zoom", null);
    };
  }, []);

  // Each new web starts centered on its root.
  useEffect(() => {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (!svg || !behavior) return;
    const { width, height } = svg.getBoundingClientRect();
    select(svg).call(behavior.transform, zoomIdentity.translate(width / 2, height / 2));
  }, [web.root]);

  const zoomBy = (factor: number) => {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (svg && behavior) select(svg).call(behavior.scaleBy, factor);
  };

  const kinds = useMemo(() => nodeKinds(web), [web]);
  const maxWeight = useMemo(
    () => Math.max(0, ...[...web.edges.values()].map((e) => e.weight)),
    [web.edges],
  );

  const radius = (id: number) => (id === web.focus ? FOCUS_R : NODE_R);
  const name = (id: number) => web.nodes.get(id)?.display_name ?? "";

  return (
    <div className="web-canvas">
      <svg
        ref={svgRef}
        className={view.k < FAR_ZOOM ? "web-svg is-far" : "web-svg"}
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelectEdge(null);
        }}
      >
        <defs>
          {TYPES.map((t) => (
            <linearGradient key={t} id={`ow-ring-${t}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: `var(--${t}-a)` }} />
              <stop offset="1" style={{ stopColor: `var(--${t}-b)` }} />
            </linearGradient>
          ))}
          {TYPES.map((t) => (
            <linearGradient key={t} id={`ow-fill-${t}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: `var(--${t}-tint-a)` }} />
              <stop offset="1" style={{ stopColor: `var(--${t}-tint-b)` }} />
            </linearGradient>
          ))}
          <linearGradient id="ow-ring-focus" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5aa9ff" />
            <stop offset="0.55" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#d16bff" />
          </linearGradient>
          <linearGradient id="ow-fill-focus" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f3f6ff" />
            <stop offset="1" stopColor="#f8f0ff" />
          </linearGradient>
        </defs>

        <g transform={view.toString()}>
          <g className="web-edges">
            {[...web.edges.values()].map((edge) => {
              const a = positions.get(edge.a);
              const b = positions.get(edge.b);
              const type = dominantType(edge.edges);
              if (!a || !b || !type) return null;
              const selected = edge.key === selectedEdge;
              const width = edgeWidth(edge.weight, maxWeight) + (selected ? 2 : 0);
              const gradientId = `ow-edge-${edge.key}`;
              return (
                <g
                  key={edge.key}
                  className={selected ? "edge is-selected" : "edge"}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={`What ${name(edge.a)} and ${name(edge.b)} share`}
                  onClick={() => onSelectEdge(selected ? null : edge.key)}
                  onKeyDown={(e) => activate(e, () => onSelectEdge(selected ? null : edge.key))}
                >
                  <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
                    <stop offset="0" style={{ stopColor: `var(--${type}-a)` }} />
                    <stop offset="1" style={{ stopColor: `var(--${type}-b)` }} />
                  </linearGradient>
                  <line className="edge-hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                  <line
                    className="edge-line"
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={`url(#${gradientId})`}
                    style={{ "--w": `${width}px` } as CSSProperties}
                  />
                </g>
              );
            })}
          </g>

          <g className="web-nodes">
            {[...web.nodes.values()].map((game) => {
              const p = positions.get(game.id);
              if (!p) return null;
              const r = radius(game.id);
              const isFocus = game.id === web.focus;
              const kind = kinds.get(game.id);
              const look = isFocus ? "focus" : kind;
              const expanded = web.expanded.includes(game.id);
              return (
                <g key={game.id} transform={`translate(${p.x},${p.y})`}>
                  <g
                    className={isFocus ? "node node-enter is-focus" : "node node-enter"}
                    role="button"
                    tabIndex={0}
                    aria-label={expanded ? game.display_name : `Expand ${game.display_name}`}
                    onClick={() => onOpen(game.id)}
                    onKeyDown={(e) => activate(e, () => onOpen(game.id))}
                  >
                    <g className="node-body">
                      {isFocus && <circle className="node-halo" r={r + 9} />}
                      <circle className="node-shadow" r={r + 1} cy={3} />
                      <circle
                        className="node-ring"
                        r={r}
                        fill={look ? `url(#ow-fill-${look})` : "#fff"}
                        stroke={look ? `url(#ow-ring-${look})` : "#d7dce3"}
                        strokeWidth={isFocus ? 5 : 3.5}
                      />
                      <text className="node-abbr" style={{ fontSize: isFocus ? 18 : 13 }} dy="0.35em">
                        {abbreviate(game.display_name)}
                      </text>
                      {pending.has(game.id) && <circle className="node-spinner" r={r + 6} />}
                      <circle className="node-outline" r={r + 12} />
                    </g>
                    <text className="node-label" y={r + 20}>
                      {truncate(game.display_name)}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      <div className="zoom-controls">
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.3)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.3)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
