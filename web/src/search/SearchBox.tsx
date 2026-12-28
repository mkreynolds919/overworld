import { useRef, useState } from "react";
import type { GameSummary } from "../api/types";
import { useGameSearch } from "./useGameSearch";
import "./SearchBox.css";

interface Props {
  onPick: (game: GameSummary) => void;
}

export function SearchBox({ onPick }: Props) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const state = useGameSearch(text);
  const input = useRef<HTMLInputElement>(null);

  const pick = (game: GameSummary) => {
    onPick(game);
    setText("");
    setOpen(false);
    input.current?.blur(); // focus stayed in the input (see the list below); this drops the phone keyboard
  };

  const showPanel = open && state.status !== "idle";

  return (
    <div
      className="search"
      onBlur={(e) => {
        // close only when focus leaves the whole box, not when it moves to a result
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <label className="search-field">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <line x1="16.5" y1="16.5" x2="21" y2="21" />
        </svg>
        <input
          ref={input}
          type="search"
          value={text}
          placeholder="Search for a game"
          aria-label="Search for a game"
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
      </label>

      {showPanel && (
        <ul
          className="search-panel"
          aria-live="polite"
          // Keep focus in the input while a result is pressed. Otherwise the input's blur
          // closes the list before the click arrives: Safari doesn't focus a tapped button,
          // so the blur looks like focus leaving the search box entirely.
          onMouseDown={(e) => e.preventDefault()}
        >
          {state.status === "loading" && <li className="search-note">Searching…</li>}
          {state.status === "error" && <li className="search-note">{state.message}</li>}
          {state.status === "done" && state.results.length === 0 && (
            <li className="search-note">No games found</li>
          )}
          {state.status === "done" &&
            state.results.map((game) => (
              <li key={game.id}>
                <button type="button" className="search-result" onClick={() => pick(game)}>
                  <span>{game.display_name}</span>
                  {game.year !== null && <span className="search-year">{game.year}</span>}
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
