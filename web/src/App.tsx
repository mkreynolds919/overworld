import { useEffect, useState, type CSSProperties } from "react";
import type { EdgeType, GameSummary } from "./api/types";
import { GamePanel } from "./panel/GamePanel";
import { SharesCard } from "./panel/SharesCard";
import { RandomButton } from "./search/RandomButton";
import { SearchBox } from "./search/SearchBox";
import { useTheme } from "./theme/useTheme";
import { useAmbience } from "./audio/useAmbience";
import { MobileSheet } from "./layout/MobileSheet";
import { FeaturedStrip } from "./welcome/FeaturedStrip";
import { AboutDialog } from "./about/AboutDialog";
import { useAboutRoute } from "./about/useAboutRoute";
import type { SheetSnap } from "./layout/sheet";
import { PHONE_QUERY, useMediaQuery } from "./layout/useMediaQuery";
import { WebCanvas } from "./web/WebCanvas";
import type { Point } from "./web/geometry";
import { useForceLayout } from "./web/useForceLayout";
import { useWeb } from "./web/useWeb";
import { useWebHistory } from "./web/useWebHistory";
import { ALL_TYPES } from "./web/urlState";
import "./App.css";

const TYPE_LABELS: Record<EdgeType, string> = { series: "Series", developer: "Developer", content: "Tags" };

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <line x1="8" y1="21" x2="15" y2="9" stroke="var(--series-a)" strokeWidth="2.5" />
      <line x1="15" y1="9" x2="23" y2="20" stroke="var(--developer-b)" strokeWidth="2.5" />
      <circle cx="8" cy="21" r="5" fill="var(--surface)" stroke="var(--text)" strokeWidth="2.5" />
      <circle cx="15" cy="9" r="5" fill="var(--surface)" stroke="var(--text)" strokeWidth="2.5" />
      <circle cx="23" cy="20" r="5" fill="var(--surface)" stroke="var(--text)" strokeWidth="2.5" />
    </svg>
  );
}

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const music = useAmbience();
  const [types, setTypes] = useState<readonly EdgeType[]>(ALL_TYPES);
  const [seed, setSeed] = useState<ReadonlyMap<number, Point> | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [preview, setPreview] = useState<GameSummary | null>(null);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const { aboutOpen, openAbout, closeAbout } = useAboutRoute();
  const [sheet, setSheet] = useState<SheetSnap>("peek");

  const { web, pending, error, start, open, replayWeb, restore } = useWeb(types);
  const positions = useForceLayout(web, seed);

  const clearOverlays = () => {
    setSelectedEdge(null);
    setPreview(null);
  };

  /** A new web (search, link, Back) starts with the phone sheet lowered, so the web shows. */
  const resetForNewWeb = () => {
    clearOverlays();
    setSheet("peek");
  };

  const history = useWebHistory({
    web,
    positions,
    types,
    busy: pending.size > 0,
    onStart: (game) => {
      resetForNewWeb();
      setSeed(null);
      start(game);
    },
    onRestore: (snapshot) => {
      resetForNewWeb();
      setTypes(snapshot.types);
      setSeed(snapshot.positions);
      restore(snapshot.web);
    },
    onReplay: (loc) => {
      resetForNewWeb();
      setTypes(loc.types);
      setSeed(null);
      replayWeb(loc.root, loc.open, loc.focus, loc.types);
    },
    onClear: () => {
      resetForNewWeb();
      setSeed(null);
      restore(null);
    },
  });

  // Escape closes the Shares card from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEdge(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Filters rebuild the web: same starting game and expansions, new connections.
  const toggleType = (type: EdgeType) => {
    const next = types.includes(type)
      ? types.filter((t) => t !== type)
      : ALL_TYPES.filter((t) => t === type || types.includes(t));
    if (next.length === 0) return;
    setTypes(next);
    setSelectedEdge(null);
    const root = web?.nodes.get(web.root);
    if (web && root) replayWeb(root, web.expanded, web.focus, next);
  };

  const focused = web ? web.nodes.get(web.focus) : undefined;
  const edge = web && selectedEdge ? web.edges.get(selectedEdge) : undefined;
  const nameOf = (id: number) => web?.nodes.get(id)?.display_name ?? "";

  return (
    <div className="app">
      <header className="app-header">
        <a
          className="app-brand"
          href="/"
          aria-label="Overworld, back to the start"
          onClick={(e) => {
            // A plain click stays in the app (keeping Back working); Ctrl/Cmd-click and
            // middle-click still open a fresh tab the normal way.
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            history.goHome();
          }}
        >
          <Logo />
          <span>Overworld</span>
        </a>
        <SearchBox onPick={history.goTo} />
        <RandomButton onPick={history.goTo} />
        <div className="header-break" aria-hidden="true" />
        <div className="connect-by" role="group" aria-label="Connect games by">
          <span className="connect-label">Connect by</span>
          {ALL_TYPES.map((type) => {
            const on = types.includes(type);
            const last = on && types.length === 1;
            return (
              <button
                key={type}
                type="button"
                className={on ? "type-pill is-on" : "type-pill"}
                aria-pressed={on}
                aria-disabled={last}
                title={last ? "At least one kind of connection is needed" : undefined}
                onClick={() => toggleType(type)}
                style={{ "--a": `var(--${type}-a)`, "--b": `var(--${type}-b)` } as CSSProperties}
              >
                <span className="type-dot" />
                {TYPE_LABELS[type]}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={music.playing ? "theme-toggle is-on" : "theme-toggle"}
          onClick={music.toggle}
          aria-pressed={music.playing}
          aria-label={music.playing ? "Turn music off" : "Turn music on"}
          title={music.playing ? "Music off" : "Music on"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
            {music.playing ? (
              <>
                <path d="M15.5 9a4 4 0 0 1 0 6" />
                <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
              </>
            ) : (
              <path d="M16 9.5l5 5M21 9.5l-5 5" />
            )}
          </svg>
        </button>
        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          {theme === "dark" ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" />
              <path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
              <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
            </svg>
          )}
        </button>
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
                clearOverlays();
                if (sheet === "full") setSheet("half"); // keep some of the web visible
                open(id);
              }}
              onSelectEdge={(key) => {
                setSelectedEdge(key);
                if (key) setSheet("peek"); // make room for the Shares card on phones
              }}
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
              <p className="empty-hint">Search for a game you love, or pick one below to start a web.</p>
              <FeaturedStrip onPick={history.goTo} />
              <button type="button" className="empty-about" onClick={openAbout}>
                About Overworld
              </button>
            </div>
          )}

          {history.canGoBack && (
            <nav className="trail" aria-label="Webs you've visited">
              <button type="button" className="trail-back" onClick={history.back} aria-label="Back to the previous web">
                ←
              </button>
              <ol>
                {history.trail.map((crumb, level) => {
                  const current = level === history.trail.length - 1;
                  return (
                    <li key={`${level}-${crumb.id}`}>
                      {current ? (
                        <span aria-current="page">{crumb.name}</span>
                      ) : (
                        <button type="button" onClick={() => history.jumpTo(level)}>
                          {crumb.name}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}

          {error && (
            <div role="alert" className="toast">
              {error}
            </div>
          )}

          {web && (
            <div className="legend">
              {ALL_TYPES.map((type) => (
                <span key={type} className={types.includes(type) ? "legend-item" : "legend-item is-off"}>
                  <span
                    className="legend-swatch"
                    style={{ background: `linear-gradient(90deg, var(--${type}-a), var(--${type}-b))` }}
                  />
                  {TYPE_LABELS[type]}
                </span>
              ))}
            </div>
          )}
        </main>

        {focused &&
          (() => {
            const panel = (
              <GamePanel
                game={preview ?? focused}
                backTo={preview ? focused.display_name : null}
                onBack={() => setPreview(null)}
                onPreview={(game) => {
                  setSelectedEdge(null);
                  setPreview(game);
                  if (sheet === "peek") setSheet("half");
                }}
                onStartWeb={history.goTo}
                onAbout={openAbout}
              />
            );
            return isPhone ? (
              <MobileSheet snap={sheet} onSnap={setSheet} label={`About ${(preview ?? focused).display_name}`}>
                {panel}
              </MobileSheet>
            ) : (
              panel
            );
          })()}
      </div>
      <AboutDialog open={aboutOpen} onClose={closeAbout} />
    </div>
  );
}
