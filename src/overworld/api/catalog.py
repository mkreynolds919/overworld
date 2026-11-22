# Load everything the API serves, once: games, edges, and version families

import pandas as pd

from overworld.config import DATA_DIR, MIN_RATINGS
from overworld.graph.families import version_families
from overworld.models.ppr import PersonalizedPageRank, product_recommender

COVER_URL = "https://images.igdb.com/igdb/image/upload/t_cover_big/{image_id}.jpg"
EDGE_TYPES = ("series", "developer", "content")
DEFAULT_WEIGHTS = (1.0, 1.0, 1.0)
MAX_CACHED_MODELS = 16


def cover_url(image_id) -> str | None:
    return COVER_URL.format(image_id=image_id) if isinstance(image_id, str) else None


def family_edges(edges: pd.DataFrame, rep_of: pd.Series) -> pd.DataFrame:
    e = edges.assign(src=edges["src"].map(rep_of), dst=edges["dst"].map(rep_of))
    e = e.dropna(subset=["src", "dst"])
    e = e[e["src"] != e["dst"]]
    lo, hi = e[["src", "dst"]].min(axis=1), e[["src", "dst"]].max(axis=1)
    e = e.assign(src=lo.astype(int), dst=hi.astype(int))
    return e.groupby(["src", "dst", "type"], as_index=False)["weight"].max()


class Catalog:
    def __init__(self, games: pd.DataFrame, edges: pd.DataFrame) -> None:
        self.games = games
        self.edges = edges
        self.family = version_families(games)
        by_rating = games.assign(family=self.family).sort_values(
            "total_rating_count", ascending=False, kind="stable"
        )
        self.representatives = by_rating.groupby("family").head(
            1
        )  # most-rated version of each game's version family
        rep_by_family = pd.Series(
            self.representatives.index, index=self.representatives["family"]
        )
        self.rep_of = self.family.map(rep_by_family)
        self.family_edges = family_edges(edges, self.rep_of)
        self._models: dict[tuple[float, ...], PersonalizedPageRank] = {}
        self.recommender(DEFAULT_WEIGHTS)

    @classmethod
    def load(cls) -> "Catalog":
        games = pd.read_parquet(DATA_DIR / "processed" / "games.parquet")
        games = games[games["total_rating_count"] >= MIN_RATINGS]
        edges = pd.read_parquet(DATA_DIR / "processed" / "edges.parquet")
        return cls(games, edges)

    def has(self, game_id: int) -> bool:
        return game_id in self.games.index

    def search(self, query: str, limit: int) -> list[int]:
        reps = self.representatives
        hits = reps[reps["name"].str.contains(query, case=False, regex=False)]
        return hits.index[:limit].tolist()

    def summary(self, game_id: int) -> dict:
        g = self.games.loc[game_id]
        return {
            "id": int(game_id),
            "display_name": g["display_name"],
            "year": None if pd.isna(g["year"]) else int(g["year"]),
            "cover_url": cover_url(g["cover_image_id"]),
        }

    def detail(self, game_id: int) -> dict:
        g = self.games.loc[game_id]
        members = self.family.index[self.family == self.family[game_id]]
        versions = self.games.loc[members].sort_values("year", kind="stable")
        summary = g.get("summary")
        return {
            **self.summary(game_id),
            "name": g["name"],
            "platforms": [str(x) for x in g["platforms"]],
            "genres": [str(x) for x in g["genres"]],
            "themes": [str(x) for x in g["themes"]],
            "series": [str(x) for x in g["series"]],
            "developers": [str(x) for x in g["developers"]],
            "versions": [
                {"id": int(v), "display_name": versions.loc[v, "display_name"]}
                for v in versions.index
            ],
            "summary": summary if isinstance(summary, str) else None,
        }

    def neighbors(
        self, game_id: int, types: list[str], limit: int, offset: int
    ) -> dict:
        rep = self.rep_of[game_id]
        fe = self.family_edges[self.family_edges["type"].isin(types)]
        mine = fe[(fe["src"] == rep) | (fe["dst"] == rep)]
        mine = mine.assign(other=mine["src"].where(mine["dst"] == rep, mine["dst"]))
        totals = (
            mine.groupby("other")["weight"]
            .sum()
            .sort_values(ascending=False, kind="stable")
        )
        page = totals.iloc[offset : offset + limit]
        return {
            "total": len(totals),
            "offset": offset,
            "neighbors": [
                {
                    **self.summary(other),
                    "weight": float(weight),
                    "edges": {
                        t: float(w)
                        for t, w in mine.loc[
                            mine["other"] == other, ["type", "weight"]
                        ].itertuples(index=False)
                    },
                }
                for other, weight in page.items()
            ],
        }

    def recommender(self, weights: tuple[float, ...]) -> PersonalizedPageRank:
        if weights not in self._models:
            if len(self._models) >= MAX_CACHED_MODELS:
                self._models.pop(next(iter(self._models)))
            type_weights = {"version": 1.0, **dict(zip(EDGE_TYPES, weights))}
            self._models[weights] = product_recommender(
                self.games, self.edges, type_weights
            )
        return self._models[weights]

    def recommendations(
        self, game_id: int, k: int, weights: tuple[float, ...]
    ) -> list[dict]:
        pairs = self.recommender(weights).recommend_scored(game_id, k)
        if not pairs:
            return []
        best = pairs[0][1]
        return [
            {**self.summary(self.rep_of[g]), "strength": s / best} for g, s in pairs
        ]
