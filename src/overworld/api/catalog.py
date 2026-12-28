# Load everything the API serves, once: games, edges, and version families

import random
from collections import Counter

import pandas as pd

from overworld.config import DATA_DIR, MIN_RATINGS, RANDOM_POOL
from overworld.graph.families import version_families
from overworld.graph.games_table import normalize_series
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
        self._linked = set(zip(self.family_edges["src"], self.family_edges["dst"]))
        self.series_sizes = Counter(k for keys in games["series"] for k in keys)
        self.tag_counts = {
            col: Counter(t for tags in games[col] for t in tags)
            for col in ("themes", "genres")
        }
        self.series_names: dict[str, str] = {}
        if "franchises" in games:
            for franchises, collections in zip(
                games["franchises"], games["collections"]
            ):
                for name in [*franchises, *collections]:
                    self.series_names.setdefault(normalize_series(name), name)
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

    def _family_attrs(self, rep: int) -> dict[str, set[str]]:
        # Series, developers, and tags across every version in rep's family
        members = self.games.loc[self.family.index[self.family == self.family[rep]]]
        return {
            col: {str(x) for values in members[col] for x in values}
            for col in ("series", "developers", "themes", "genres")
        }

    def explain(self, a: int, b: int, weights: tuple[float, ...]) -> dict:
        ra, rb = int(self.rep_of[a]), int(self.rep_of[b])
        A, B = self._family_attrs(ra), self._family_attrs(rb)
        shares = []

        series = sorted(A["series"] & B["series"], key=lambda k: self.series_sizes[k])
        if series:
            shares.append(
                {
                    "type": "series",
                    "items": [self.series_names.get(k, k) for k in series],
                }
            )
        developers = sorted(A["developers"] & B["developers"])
        if developers:
            shares.append({"type": "developer", "items": developers})
        tags = [
            *sorted(
                A["themes"] & B["themes"], key=lambda t: self.tag_counts["themes"][t]
            ),
            *sorted(
                A["genres"] & B["genres"], key=lambda t: self.tag_counts["genres"][t]
            ),
        ]
        if tags:
            shares.append({"type": "content", "items": tags})

        bridge = None
        if (min(ra, rb), max(ra, rb)) not in self._linked:
            m = self.recommender(weights).best_bridge(ra, rb)
            bridge = self.summary(int(self.rep_of[m])) if m is not None else None
        return {"shares": shares, "connected_through": bridge}

    def random_id(self, rng: random.Random, pool: int = RANDOM_POOL) -> int:
        # Pick a random game from the most-rated pool
        top = self.representatives.index[:pool]
        return int(top[rng.randrange(len(top))])

    def sample_ids(self, rng: random.Random, k: int, pool: int = RANDOM_POOL) -> list[int]:
        # k distinct games from the most-rated pool, in random order
        top = self.representatives.index[:pool]
        k = min(k, len(top))
        return [int(i) for i in rng.sample(list(top), k)]
