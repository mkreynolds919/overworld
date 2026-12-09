import { useState } from "react";
import type { EdgeType } from "./api/types";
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

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-brand">
          <Logo />
          <span>Overworld</span>
        </div>
        <SearchBox
          onPick={(game) => {
            setSelectedEdge(null);
            start(game);
          }}
        />
      </header>

      <main className="app-main">
        {web ? (
          <WebCanvas
            web={web}
            positions={positions}
            pending={pending}
            selectedEdge={selectedEdge}
            onOpen={(id) => {
              setSelectedEdge(null);
              open(id);
            }}
            onSelectEdge={setSelectedEdge}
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
                <span className="legend-swatch" style={{ background: `linear-gradient(90deg, var(--${type}-a), var(--${type}-b))` }} />
                {label}
              </span>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
