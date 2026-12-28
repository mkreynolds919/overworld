import { useEffect, useRef, type PointerEvent } from "react";
import { api } from "../api/games";
import { coverAt } from "../api/covers";
import type { GameSummary } from "../api/types";
import { useRequest } from "../data/useRequest";
import { abbreviate } from "../web/geometry";
import { MARQUEE_SPEED, RESUME_AFTER_MS, wrapPosition } from "./marquee";
import "./FeaturedStrip.css";

interface Props {
  onPick: (game: GameSummary) => void;
}

/**
 * A row of popular games that drifts sideways on its own. People can also scroll it
 * themselves (swipe, mouse wheel, trackpad or drag); it pauses while they do, or while
 * the mouse is over it, and picks up again a moment later. Clicking a game starts a web.
 */
export function FeaturedStrip({ onPick }: Props) {
  const games = useRequest("featured", (signal) => api.featured(24, signal));
  const list = games.status === "done" ? games.data : [];
  const scroller = useRef<HTMLDivElement>(null);

  useAutoScroll(scroller, list.length);
  const drag = useMouseDrag(scroller);

  // Nothing to show while loading or if the request fails: the search box still works.
  if (list.length < 4) return null;

  // Two copies back to back make the loop seamless; the second is only for looks.
  const items = [...list.map((g) => ({ g, copy: false })), ...list.map((g) => ({ g, copy: true }))];

  return (
    <div className="featured" role="group" aria-label="Popular games to start from">
      <div
        ref={scroller}
        className="featured-scroller"
        onPointerDown={drag.onPointerDown}
        onPointerMove={drag.onPointerMove}
        onPointerUp={drag.onPointerUp}
        onPointerCancel={drag.onPointerUp}
        onClickCapture={drag.onClickCapture}
      >
        {items.map(({ g, copy }, i) => {
          const cover = coverAt(g.cover_url, "cover_small_2x");
          return (
            <button
              key={`${g.id}-${i}`}
              type="button"
              className="featured-game"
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
  );
}

/**
 * Moves the strip a little every frame. The position is kept as a float, because
 * browsers round scrollLeft and a fraction of a pixel per frame would otherwise
 * never move. Any scroll that didn't come from here is someone scrolling by hand:
 * the strip follows them, then waits before moving again.
 */
function useAutoScroll(ref: React.RefObject<HTMLDivElement | null>, count: number) {
  useEffect(() => {
    const el = ref.current;
    if (!el || count === 0) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let pos = el.scrollLeft;
    let last = 0;
    let frame = 0;
    let pausedUntil = 0;
    let hovered = false;
    const loop = () => el.scrollWidth / 2;
    const pause = () => {
      pausedUntil = performance.now() + RESUME_AFTER_MS;
    };

    const tick = (t: number) => {
      const dt = last ? Math.min(t - last, 100) : 0;
      last = t;
      // Stays still while a keyboard user is tabbing through it (:focus-visible, so a
      // mouse press, which also focuses the button, doesn't stop it for good).
      if (!hovered && t > pausedUntil && !el.querySelector(":focus-visible")) {
        pos = wrapPosition(pos + (MARQUEE_SPEED * dt) / 1000, loop());
        el.scrollLeft = pos;
      }
      frame = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      // Our own writes land within a pixel of `pos`; anything else is the person.
      if (Math.abs(el.scrollLeft - pos) <= 1) return;
      pause();
      const wrapped = wrapPosition(el.scrollLeft, loop());
      if (wrapped !== el.scrollLeft) el.scrollLeft = wrapped; // keep hand-scrolling endless too
      pos = wrapped;
    };

    // A vertical mouse wheel scrolls the strip sideways instead of doing nothing.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // trackpads already scroll sideways
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };

    const onEnter = (e: globalThis.PointerEvent) => {
      if (e.pointerType === "mouse") hovered = true;
    };
    const onLeave = () => {
      hovered = false;
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("touchstart", pause, { passive: true });
    if (!reduceMotion) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("touchstart", pause);
    };
  }, [ref, count]);
}

/** Click-and-drag scrolling with a mouse. A drag isn't a click, so it doesn't open a game. */
function useMouseDrag(ref: React.RefObject<HTMLDivElement | null>) {
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.pointerType !== "mouse" || e.button !== 0 || !ref.current) return;
      drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false };
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      const el = ref.current;
      if (!d || !el) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 5) {
        d.moved = true;
        el.setPointerCapture(e.pointerId);
        el.classList.add("is-dragging");
      }
      if (d.moved) el.scrollLeft = d.left - dx;
    },
    onPointerUp() {
      suppressClick.current = !!drag.current?.moved;
      drag.current = null;
      ref.current?.classList.remove("is-dragging");
    },
    onClickCapture(e: React.MouseEvent) {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}
