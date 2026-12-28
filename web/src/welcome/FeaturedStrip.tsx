import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { api } from "../api/games";
import { coverAt } from "../api/covers";
import type { GameSummary } from "../api/types";
import { useRequest } from "../data/useRequest";
import { abbreviate } from "../web/geometry";
import { MARQUEE_SPEED, clampSpeed, relaxVelocity, wrapPosition } from "./marquee";
import "./FeaturedStrip.css";

interface Props {
  onPick: (game: GameSummary) => void;
}

/**
 * A row of popular games that's always drifting sideways. Dragging, flicking or the
 * mouse wheel throws it; the throw then fades smoothly back to its cruising speed, so
 * it never stops dead. Clicking a game (without dragging) starts a web from it.
 */
export function FeaturedStrip({ onPick }: Props) {
  const games = useRequest("featured", (signal) => api.featured(24, signal));
  const list = games.status === "done" ? games.data : [];
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = usePausedSetting();
  const handlers = useMarquee(viewport, track, list.length, paused);

  // Nothing to show while loading or if the request fails: the search box still works.
  if (list.length < 4) return null;

  // Two copies back to back make the loop seamless; the second is only for looks.
  const items = [...list.map((g) => ({ g, copy: false })), ...list.map((g) => ({ g, copy: true }))];

  return (
    <div className="featured" role="group" aria-label="Popular games to start from">
      <div ref={viewport} className="featured-viewport" {...handlers}>
        <div ref={track} className="featured-track">
          {items.map(({ g, copy }, i) => {
            const cover = coverAt(g.cover_url, "cover_small_2x");
            return (
              <button
                key={`${g.id}-${i}`}
                type="button"
                className="featured-game"
                data-first-copy={i === list.length || undefined}
                onClick={() => onPick(g)}
                aria-hidden={copy || undefined}
                tabIndex={copy ? -1 : undefined}
                title={g.display_name}
              >
                <span className="featured-ring">
                  {cover ? (
                    <img src={cover} alt="" loading="lazy" draggable={false} />
                  ) : (
                    <span className="featured-abbr">{abbreviate(g.display_name)}</span>
                  )}
                </span>
                <span className="featured-name">{g.display_name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        className="featured-pause"
        onClick={() => setPaused(!paused)}
        aria-pressed={paused}
        aria-label={paused ? "Play the moving games" : "Pause the moving games"}
        title={paused ? "Play" : "Pause"}
      >
        {paused ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="5" y="4" width="5" height="16" rx="1.5" />
            <rect x="14" y="4" width="5" height="16" rx="1.5" />
          </svg>
        )}
      </button>
    </div>
  );
}

const PAUSED_KEY = "overworld-strip-paused";

/** Whether the strip is paused, remembered on this device so it stays paused next visit. */
function usePausedSetting(): [boolean, (paused: boolean) => void] {
  const [paused, setPaused] = useState(() => {
    try {
      return localStorage.getItem(PAUSED_KEY) === "1";
    } catch {
      return false; // storage can be blocked (private modes, some embeds)
    }
  });
  const update = (next: boolean) => {
    setPaused(next);
    try {
      if (next) localStorage.setItem(PAUSED_KEY, "1");
      else localStorage.removeItem(PAUSED_KEY);
    } catch {
      // not remembered, but still paused for this visit
    }
  };
  return [paused, update];
}

interface Drag {
  id: number;
  startX: number;
  startPos: number;
  lastX: number;
  lastT: number;
  velocity: number; // px per second, in the strip's direction
  moved: boolean;
}

/**
 * The strip's motion. Every frame its speed relaxes toward the cruising speed and the
 * position moves by speed × time. While a finger or the mouse holds it, it follows the
 * pointer instead; letting go hands over the pointer's speed, which then fades out.
 * The position is applied as a transform, which moves in fractions of a pixel (scrollLeft
 * rounds) and doesn't fight the browser's own scrolling.
 */
function useMarquee(
  viewportRef: RefObject<HTMLDivElement | null>,
  trackRef: RefObject<HTMLDivElement | null>,
  count: number,
  paused: boolean,
) {
  const pos = useRef(0);
  const velocity = useRef(paused ? 0 : MARQUEE_SPEED); // paused on arrival: start still
  const drag = useRef<Drag | null>(null);
  // When the last drag ended: a click right after one is the drag's own, not a tap.
  const dragEndedAt = useRef(-Infinity);
  const loop = useRef(0);
  // Read by the animation loop, which is set up once.
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || count === 0) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    // One copy's width, gap included: where the second copy's first game starts.
    const measure = () => {
      const second = track.querySelector<HTMLElement>("[data-first-copy]");
      loop.current = second ? second.offsetLeft - (track.firstElementChild as HTMLElement).offsetLeft : 0;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);

    let last = 0;
    let frame = 0;
    const tick = (t: number) => {
      const dt = last ? Math.min(t - last, 100) / 1000 : 0;
      last = t;
      if (!drag.current) {
        // Cruise, except when paused, for keyboard users tabbing through it (they get a
        // still row) and for people who asked their system for less motion. Throws still
        // work in all three; the strip just glides to a stop afterwards.
        const still = pausedRef.current || reduceMotion || !!viewport.querySelector(":focus-visible");
        velocity.current = relaxVelocity(velocity.current, still ? 0 : MARQUEE_SPEED, dt);
        pos.current = wrapPosition(pos.current + velocity.current * dt, loop.current);
      }
      track.style.transform = `translate3d(${-pos.current}px, 0, 0)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // The mouse wheel or a trackpad gives it a push in the direction scrolled.
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? delta * 16 : delta; // some mice report lines, not pixels
      velocity.current = clampSpeed(velocity.current + px * 5);
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.removeEventListener("wheel", onWheel);
    };
  }, [viewportRef, trackRef, count]);

  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag.current = {
        id: e.pointerId,
        startX: e.clientX,
        startPos: pos.current,
        lastX: e.clientX,
        lastT: e.timeStamp,
        velocity: velocity.current,
        moved: false,
      };
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.startX;
      if (!d.moved) {
        if (Math.abs(dx) < 6) return; // a small wobble is still a click
        d.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.classList.add("is-dragging");
      }
      const dt = (e.timeStamp - d.lastT) / 1000;
      if (dt > 0) d.velocity = 0.7 * (-(e.clientX - d.lastX) / dt) + 0.3 * d.velocity;
      d.lastX = e.clientX;
      d.lastT = e.timeStamp;
      pos.current = wrapPosition(d.startPos - dx, loop.current);
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      if (!d.moved) return; // a click: the button's own onClick opens the game
      e.currentTarget.classList.remove("is-dragging");
      dragEndedAt.current = e.timeStamp;
      // Held still before letting go: no throw, it just eases back up to cruising.
      velocity.current = e.timeStamp - d.lastT > 80 ? 0 : clampSpeed(d.velocity);
    },
    onPointerCancel(e: PointerEvent<HTMLDivElement>) {
      if (drag.current?.id !== e.pointerId) return;
      drag.current = null;
      e.currentTarget.classList.remove("is-dragging");
    },
    onClickCapture(e: React.MouseEvent) {
      if (e.timeStamp - dragEndedAt.current > 300) return;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}
