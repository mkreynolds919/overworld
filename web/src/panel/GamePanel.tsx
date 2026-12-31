import { useState } from "react";
import { coverAt } from "../api/covers";
import { api } from "../api/games";
import type { GameSummary, Recommendation } from "../api/types";
import { useRequest } from "../data/useRequest";
import { abbreviate } from "../web/geometry";
import "./GamePanel.css";

interface Props {
  game: GameSummary;
  /** Set when showing a recommendation instead of the focused game. */
  backTo: string | null;
  onBack: () => void;
  onPreview: (game: GameSummary) => void;
  onStartWeb: (game: GameSummary) => void;
  onAbout: () => void;
}

interface Suggestion extends Recommendation {
  via: GameSummary | null;
}

async function loadSuggestions(id: number, signal: AbortSignal): Promise<Suggestion[]> {
  const recs = await api.recommendations(id, 3, signal);
  // "via X" comes from the explanation's bridge game; a failed explanation just omits it.
  const explained = await Promise.all(recs.map((r) => api.explain(id, r.id, signal).catch(() => null)));
  return recs.map((r, i) => ({ ...r, via: explained[i]?.connected_through ?? null }));
}

function WebIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <circle cx="5" cy="5" r="2" />
      <circle cx="19" cy="6" r="2" />
      <circle cx="18" cy="19" r="2" />
      <line x1="9.8" y1="9.8" x2="6.4" y2="6.4" />
      <line x1="14.6" y1="10.4" x2="17.4" y2="7.2" />
      <line x1="14.3" y1="14.3" x2="16.6" y2="17.6" />
    </svg>
  );
}

function RecBadge({ game }: { game: GameSummary }) {
  const [broken, setBroken] = useState(false);
  const cover = broken ? null : coverAt(game.cover_url, "cover_small_2x");
  return (
    <span className="rec-badge">
      {cover ? <img src={cover} alt="" onError={() => setBroken(true)} /> : abbreviate(game.display_name)}
    </span>
  );
}

function Tags({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  if (items.length === 0) return null;
  return (
    <section className="panel-section">
      <h3 className="panel-heading">{title}</h3>
      <div className="panel-tags">
        {items.map((item) => (
          <span key={item} className={`panel-tag tone-${tone}`}>
            {item}
          </span>
        ))}
      </div>
    </section>
  );
}

export function GamePanel({ game, backTo, onBack, onPreview, onStartWeb, onAbout }: Props) {
  const detail = useRequest(`game:${game.id}`, (signal) => api.game(game.id, signal));
  const suggestions = useRequest(backTo ? null : `recs:${game.id}`, (signal) => loadSuggestions(game.id, signal));
  const [expandedSummary, setExpandedSummary] = useState<number | null>(null);

  const d = detail.status === "done" ? detail.data : null;
  const meta = [game.year, d?.developers.join(", ")].filter(Boolean).join(" · ");
  const showFullSummary = expandedSummary === game.id;
  const [brokenCover, setBrokenCover] = useState<number | null>(null);
  const cover = brokenCover === game.id ? null : coverAt(game.cover_url, "cover_big_2x");

  return (
    <aside className="panel" aria-label={`About ${game.display_name}`}>
      <div className={cover ? "panel-hero" : "panel-hero is-empty"}>
        {cover ? (
          <img
            key={cover}
            className="panel-hero-image"
            src={cover}
            alt={`Cover art for ${game.display_name}`}
            onError={() => setBrokenCover(game.id)}
          />
        ) : (
          <span className="panel-hero-abbr">{abbreviate(game.display_name)}</span>
        )}
        {backTo && (
          <button type="button" className="chip-button panel-back" onClick={onBack}>
            ← Back to {backTo}
          </button>
        )}
      </div>

      <header className="panel-title">
        <h2>{game.display_name}</h2>
        {meta && <p className="panel-meta">{meta}</p>}
        {d && d.platforms.length > 0 && <p className="panel-platforms">{d.platforms.join(" · ")}</p>}
      </header>

      {backTo && (
        <button type="button" className="primary-button" onClick={() => onStartWeb(game)}>
          Start a new web from this game
        </button>
      )}

      {detail.status === "loading" && <p className="panel-note">Loading details…</p>}
      {detail.status === "error" && <p className="panel-note">{detail.message}</p>}

      {d && (
        <>
          {d.summary && (
            <section className="panel-section">
              <p className={showFullSummary ? "panel-summary" : "panel-summary is-clamped"}>{d.summary}</p>
              {d.summary.length > 280 && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setExpandedSummary(showFullSummary ? null : game.id)}
                >
                  {showFullSummary ? "Show less" : "Show more"}
                </button>
              )}
            </section>
          )}
        </>
      )}

      {/* Recommendations come before the reference details: they're what keeps people exploring. */}
      {!backTo && (
        <section className="panel-section panel-recs">
          <h3 className="panel-heading">You might also like</h3>
          {suggestions.status === "loading" && <p className="panel-note">Finding games…</p>}
          {suggestions.status === "error" && <p className="panel-note">{suggestions.message}</p>}
          {suggestions.status === "done" && suggestions.data.length === 0 && (
            <p className="panel-note">No suggestions for this game yet.</p>
          )}
          {suggestions.status === "done" &&
            suggestions.data.map((rec) => (
              <div key={rec.id} className="rec-row">
                <button
                  type="button"
                  className="rec-main"
                  onClick={() => onPreview(rec)}
                  aria-label={`Preview ${rec.display_name}`}
                >
                  <RecBadge game={rec} />
                  <span className="rec-text">
                    <span className="rec-name">{rec.display_name}</span>
                    {rec.via && <span className="rec-via">via {rec.via.display_name}</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className="rec-web"
                  onClick={() => onStartWeb(rec)}
                  aria-label={`Start a new web from ${rec.display_name}`}
                  title="Start a new web"
                >
                  <WebIcon />
                </button>
              </div>
            ))}
        </section>
      )}

      {d && (
        <>
          <Tags title="Series" items={d.series} tone="series" />
          <Tags title="Genres & themes" items={[...d.genres, ...d.themes]} tone="content" />
          {d.versions.length > 1 && (
            <section className="panel-section">
              <h3 className="panel-heading">Versions</h3>
              <ul className="panel-versions">
                {d.versions.map((v) => (
                  <li key={v.id}>{v.display_name}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="panel-credit">
        Game data and cover art from IGDB
        <span aria-hidden="true"> · </span>
        <button type="button" className="panel-about" onClick={onAbout}>
          About
        </button>
      </p>
    </aside>
  );
}
