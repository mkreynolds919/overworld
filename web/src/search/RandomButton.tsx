import { useEffect, useRef, useState } from "react";
import { api } from "../api/games";
import { ApiError } from "../api/http";
import type { GameSummary } from "../api/types";
import "./RandomButton.css";

interface Props {
  onPick: (game: GameSummary) => void;
}

/** "Surprise me": starts a web from a random well-known game. */
export function RandomButton({ onPick }: Props) {
  const [busy, setBusy] = useState(false);
  // The dice keeps spinning until a turn ends after the request finishes.
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const roll = () => {
    if (busy) return;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    // With reduced motion there's no animation to end a turn, so don't start one.
    setSpinning(!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    setError(null);
    api
      .random(c.signal)
      .then((game) => {
        if (!c.signal.aborted) onPick(game);
      })
      .catch((err: unknown) => {
        if (c.signal.aborted) return;
        setError(err instanceof ApiError && err.status === 0 ? "Can't reach the server" : "Couldn't pick a game");
      })
      .finally(() => {
        if (!c.signal.aborted) setBusy(false);
      });
  };

  return (
    <div className="random">
      <button
        type="button"
        className={busy || spinning ? "random-button is-rolling" : "random-button"}
        onClick={roll}
        aria-busy={busy}
        aria-label="Start from a random game"
        title="Surprise me"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
          onAnimationIteration={() => {
            if (!busy) setSpinning(false);
          }}
        >
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
        </svg>
        <span>Surprise me</span>
      </button>
      {error && (
        <span role="alert" className="random-error">
          {error}
        </span>
      )}
    </div>
  );
}
