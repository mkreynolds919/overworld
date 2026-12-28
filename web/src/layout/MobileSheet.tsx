import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { nearestSnap, nextSnap, snapHeights, type SheetSnap } from "./sheet";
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

/**
 * A bottom sheet for phones with three resting heights. Drag the handle to resize it
 * (it settles at the nearest height), or tap or press the handle to step through them.
 */
export function MobileSheet({ snap, onSnap, label, children }: Props) {
  const sheetRef = useRef<HTMLElement>(null);
  const drag = useRef<{ startY: number; startHeight: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  const [dragHeight, setDragHeight] = useState<number | null>(null);

  const containerHeight = () => sheetRef.current?.parentElement?.getBoundingClientRect().height ?? 0;

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    drag.current = { startY: e.clientY, startHeight: sheet.getBoundingClientRect().height, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = d.startY - e.clientY;
    if (Math.abs(dy) > 4) d.moved = true;
    if (!d.moved) return;
    const heights = snapHeights(containerHeight());
    setDragHeight(Math.min(heights.full, Math.max(heights.peek, d.startHeight + dy)));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    skipClick.current = true; // a drag also fires a click at the end; don't count it as a tap
    const settled = dragHeight ?? d.startHeight;
    setDragHeight(null);
    onSnap(nearestSnap(settled, snapHeights(containerHeight())));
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
          if (skipClick.current) {
            skipClick.current = false;
            return;
          }
          onSnap(nextSnap(snap));
        }}
      >
        <span />
      </button>
      <div className="sheet-body">{children}</div>
    </section>
  );
}
