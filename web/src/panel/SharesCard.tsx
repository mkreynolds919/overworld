import { api } from "../api/games";
import type { EdgeType } from "../api/types";
import { useRequest } from "../data/useRequest";
import "./SharesCard.css";

interface Props {
  a: { id: number; name: string };
  b: { id: number; name: string };
  onClose: () => void;
}

const LABELS: Record<EdgeType, string> = { series: "Series", developer: "Developer", content: "Tags" };

export function SharesCard({ a, b, onClose }: Props) {
  const explanation = useRequest(`explain:${a.id}-${b.id}`, (signal) => api.explain(a.id, b.id, signal));

  return (
    <div className="shares-card" role="dialog" aria-label={`What ${a.name} and ${b.name} share`}>
      <div className="shares-head">
        <p className="shares-title">
          {a.name} <span className="shares-amp">&amp;</span> {b.name}
        </p>
        <button type="button" className="shares-close" aria-label="Close" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </button>
      </div>

      {explanation.status === "loading" && <p className="shares-note">Loading…</p>}
      {explanation.status === "error" && <p className="shares-note">{explanation.message}</p>}
      {explanation.status === "done" && (
        <>
          {explanation.data.shares.length === 0 && <p className="shares-note">No shared tags.</p>}
          {explanation.data.shares.map((group) => (
            <div key={group.type} className="shares-group">
              <span className="shares-label">{LABELS[group.type] ?? group.type}</span>
              <div className="shares-items">
                {group.items.map((item) => (
                  <span key={item} className={`shares-item tone-${group.type}`}>
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {explanation.data.connected_through && (
            <p className="shares-note">Connected through {explanation.data.connected_through.display_name}</p>
          )}
        </>
      )}
    </div>
  );
}
