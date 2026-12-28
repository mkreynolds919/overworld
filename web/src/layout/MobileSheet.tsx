import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { nextSnap, settleSnap, snapHeights, swipeMovesSheet, type SheetSnap } from "./sheet";
import "./MobileSheet.css";

interface Props {
  snap: SheetSnap;
  onSnap: (snap: SheetSnap) => void;
  label: string;
  children: ReactNode;
}

const LABELS: Record<SheetSnap, string> = {
  peek: "Show more details",
  half: "Expand details",
  full: "Collapse details",
};

interface Drag {
  startY: number;
  startHeight: number;
  lastY: number;
  lastT: number;
  velocity: number; // px per ms, positive when moving up
  mode: "undecided" | "sheet" | "scroll";
  onHandle: boolean;
}

/**
 * A bottom sheet for phones with three resting heights.
 *
 * Touch: swipe anywhere on the sheet to move it. Below full height every vertical
 * swipe moves the sheet; at full height the content scrolls, and a swipe down from
 * the top of the content pulls the sheet down. A quick flick moves one height.
 * Mouse: drag the handle. Tapping or pressing the handle steps through the heights.
 */
export function MobileSheet({ snap, onSnap, label, children }: Props) {
  const sheetRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  // When the last drag ended: a click right after one is the drag's own, not a tap.
  const dragEndedAt = useRef(0);

  // The touch listeners are attached once, so they read the latest props through refs.
  const latest = useRef({ snap, onSnap });
  useEffect(() => {
    latest.current = { snap, onSnap };
  });

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    let drag: Drag | null = null;
    let height = 0;

    const heights = () => snapHeights(sheet.parentElement?.getBoundingClientRect().height ?? 0);

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        drag = null;
        return;
      }
      const y = e.touches[0].clientY;
      height = sheet.getBoundingClientRect().height;
      drag = {
        startY: y,
        startHeight: height,
        lastY: y,
        lastT: e.timeStamp,
        velocity: 0,
        mode: "undecided",
        onHandle: !!(e.target as Element).closest(".sheet-handle"),
      };
    };

    const onMove = (e: TouchEvent) => {
      if (!drag || drag.mode === "scroll") return;
      const y = e.touches[0].clientY;
      const dy = drag.startY - y;
      if (drag.mode === "undecided") {
        if (dy === 0) return;
        // Decided on the first movement, while the browser still lets us cancel scrolling.
        const scrollTop = bodyRef.current?.scrollTop ?? 0;
        drag.mode = drag.onHandle || swipeMovesSheet(latest.current.snap, dy, scrollTop) ? "sheet" : "scroll";
        if (drag.mode === "scroll") return;
      }
      if (e.cancelable) e.preventDefault();
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.velocity = 0.8 * ((drag.lastY - y) / dt) + 0.2 * drag.velocity;
      drag.lastY = y;
      drag.lastT = e.timeStamp;
      const h = heights();
      height = Math.min(h.full, Math.max(h.peek, drag.startHeight + dy));
      setDragHeight(height);
    };

    const onEnd = (e: TouchEvent) => {
      const d = drag;
      drag = null;
      if (!d || d.mode !== "sheet") return;
      // A finger that stopped before lifting isn't a flick.
      const velocity = e.timeStamp - d.lastT > 80 ? 0 : d.velocity;
      dragEndedAt.current = performance.now();
      setDragHeight(null);
      latest.current.onSnap(settleSnap(latest.current.snap, height, velocity, heights()));
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    // Not passive, so it can stop the content scrolling while the sheet moves.
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    return () => {
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  // Mouse dragging on the handle (touch is handled above).
  const mouse = useRef<{ startY: number; startHeight: number; moved: boolean } | null>(null);
  const containerHeight = () => sheetRef.current?.parentElement?.getBoundingClientRect().height ?? 0;

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse" || !sheetRef.current) return;
    mouse.current = { startY: e.clientY, startHeight: sheetRef.current.getBoundingClientRect().height, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const m = mouse.current;
    if (!m) return;
    const dy = m.startY - e.clientY;
    if (Math.abs(dy) > 4) m.moved = true;
    if (!m.moved) return;
    const h = snapHeights(containerHeight());
    setDragHeight(Math.min(h.full, Math.max(h.peek, m.startHeight + dy)));
  };

  const onPointerUp = () => {
    const m = mouse.current;
    mouse.current = null;
    if (!m?.moved) return;
    dragEndedAt.current = performance.now();
    const settled = dragHeight ?? m.startHeight;
    setDragHeight(null);
    onSnap(settleSnap(snap, settled, 0, snapHeights(containerHeight())));
  };

  return (
    <section
      ref={sheetRef}
      className={`sheet is-${snap}${dragHeight !== null ? " is-dragging" : ""}`}
      style={dragHeight !== null ? { height: dragHeight } : undefined}
      aria-label={label}
    >
      <button
        type="button"
        className="sheet-handle"
        aria-label={LABELS[snap]}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => {
          if (performance.now() - dragEndedAt.current < 300) return;
          onSnap(nextSnap(snap));
        }}
      >
        <span />
      </button>
      <div ref={bodyRef} className="sheet-body">
        {children}
      </div>
    </section>
  );
}
