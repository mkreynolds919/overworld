import { useEffect, useState } from "react";
import type { EdgeType, GameSummary } from "./api/types";
import { GamePanel } from "./panel/GamePanel";
import { SharesCard } from "./panel/SharesCard";
import { SearchBox } from "./search/SearchBox";
import { WebCanvas } from "./web/WebCanvas";
import { useForceLayout } from "./web/useForceLayout";
import { useWeb } from "./web/useWeb";
import "./App.css";

const ALL_TYPES: readonly EdgeType[] = ["series", "developer", "content"];

const LEGEND: { type: EdgeType; label: string }[] = [
  { type: "series", label: "Series" },
  { type: "developer", label: "Developer" },
  { type: "content", label: "Tags" },
];

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <line x1="8" y1="21" x2="15" y2="9" stroke="var(--series-a)" strokeWidth="2.5" />
      <line x1="15" y1="9" x2="23" y2="20" stroke="var(--developer-b)" strokeWidth="2.5" />
      <circle cx="8" cy="21" r="5" fill="#fff" stroke="var(--text)" strokeWidth="2.5" />
      <circle cx="15" cy="9" r="5" fill="#fff" stroke="var(--text)" strokeWidth="2.5" />
      <circle cx="23" cy="20" r="5" fill="#fff" stroke="var(--text)" strokeWidth="2.5" />
    </svg>
  );
}

export default function App() {
  const { web, pending, error, start, open } = useWeb(ALL_TYPES);
  const positions = useForceLayout(web);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [preview, setPreview] = useState<GameSummary | null>(null);

  // Escape closes the Shares card from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEdge(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const startWeb = (game: GameSummary) => {
    setSelectedEdge(null);
    setPreview(null);
    start(game);
  };

  const focused = web ? web.nodes.get(web.focus) : undefined;
  const edge = web && selectedEdge ? web.edges.get(selectedEdge) : undefined;
  const nameOf = (id: number) => web?.nodes.get(id)?.display_name ?? "";

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-brand">
          <Logo />
          <span>Overworld</span>
        </div>
        <SearchBox onPick={startWeb} />
      </header>

      <div className="app-body">
        <main className="app-main">
          {web ? (
            <WebCanvas
              web={web}
              positions={positions}
              pending={pending}
              selectedEdge={selectedEdge}
              onOpen={(id) => {
                setSelectedEdge(null);
                setPreview(null);
                open(id);
              }}
              onSelectEdge={setSelectedEdge}
              edgeCard={
                edge && (
                  <SharesCard
                    key={edge.key}
                    a={{ id: edge.a, name: nameOf(edge.a) }}
                    b={{ id: edge.b, name: nameOf(edge.b) }}
                    onClose={() => setSelectedEdge(null)}
                  />
                )
              }
            />
          ) : (
            <div className="empty-state">
              <p className="empty-title">Explore the overworld of video games</p>
              <p className="empty-hint">Search for a game you love to start a web.</p>
            </div>
          )}

          {error && (
            <div role="alert" className="toast">
              {error}
            </div>
          )}

          {web && (
            <div className="legend">
              {LEGEND.map(({ type, label }) => (
                <span key={type} className="legend-item">
                  <span
                    className="legend-swatch"
                    style={{ background: `linear-gradient(90deg, var(--${type}-a), var(--${type}-b))` }}
                  />
                  {label}
                </span>
              ))}
            </div>
          )}
        </main>

        {focused && (
          <GamePanel
            game={preview ?? focused}
            backTo={preview ? focused.display_name : null}
            onBack={() => setPreview(null)}
            onPreview={(game) => {
              setSelectedEdge(null);
              setPreview(game);
            }}
            onStartWeb={startWeb}
          />
        )}
      </div>
    </div>
  );
}
