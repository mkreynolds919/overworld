export type EdgeType = "series" | "developer" | "content";

export interface GameSummary {
  id: number;
  display_name: string;
  year: number | null;
  cover_url: string | null;
}

export interface Version {
  id: number;
  display_name: string;
}

export interface GameDetail extends GameSummary {
  name: string;
  platforms: string[];
  genres: string[];
  themes: string[];
  series: string[];
  developers: string[];
  versions: Version[];
  summary: string | null;
}

export interface Health {
  status: string;
  games: number;
}

export interface Neighbor extends GameSummary {
  weight: number;
  edges: Partial<Record<EdgeType, number>>;
}

export interface NeighborPage {
  total: number;
  offset: number;
  neighbors: Neighbor[];
}

export interface Recommendation extends GameSummary {
  strength: number;
}

export interface ShareGroup {
  type: EdgeType;
  items: string[];
}

export interface Explanation {
  shares: ShareGroup[];
  connected_through: GameSummary | null;
}