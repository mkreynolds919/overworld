import random
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from overworld.api.catalog import DEFAULT_WEIGHTS, EDGE_TYPES, Catalog
from overworld.api.schemas import (
    Explanation,
    GameDetail,
    GameSummary,
    Health,
    NeighborPage,
    Recommendation,
)
from overworld.config import cors_origins as configured_origins

EdgeType = Literal["series", "developer", "content"]


def create_app(
    catalog: Catalog | None = None,
    cors_origins: list[str] | None = None,
    rng: random.Random | None = None,
) -> FastAPI:
    rng = rng or random.Random()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if catalog is None:
            app.state.catalog = Catalog.load()
        yield

    app = FastAPI(title="Overworld", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins
        if cors_origins is not None
        else configured_origins(),
        allow_methods=["GET"],
    )
    if catalog is not None:
        app.state.catalog = catalog

    def get_catalog(request: Request) -> Catalog:
        return request.app.state.catalog

    def require_game(game_id: int, cat: Catalog) -> None:
        if not cat.has(game_id):
            raise HTTPException(status_code=404, detail=f"no game with id {game_id}")

    def edge_weights(
        series: float = Query(DEFAULT_WEIGHTS[0], ge=0, le=5),
        developer: float = Query(DEFAULT_WEIGHTS[1], ge=0, le=5),
        content: float = Query(DEFAULT_WEIGHTS[2], ge=0, le=5),
    ) -> tuple[float, float, float]:
        return (series, developer, content)

    @app.get("/health", response_model=Health)
    def health(cat: Catalog = Depends(get_catalog)):
        return {"status": "ok", "games": len(cat.games)}

    @app.get("/games/search", response_model=list[GameSummary])
    def search(
        q: str = Query(min_length=1, max_length=100),
        limit: int = Query(10, ge=1, le=50),
        cat: Catalog = Depends(get_catalog),
    ):
        return [cat.summary(g) for g in cat.search(q, limit)]

    @app.get("/games/random", response_model=GameSummary)
    def random_game(response: Response, cat: Catalog = Depends(get_catalog)):
        response.headers["Cache-Control"] = "no-store"
        return cat.summary(cat.random_id(rng))

    @app.get("/games/featured", response_model=list[GameSummary])
    def featured_games(
        response: Response,
        limit: int = Query(24, ge=1, le=48),
        cat: Catalog = Depends(get_catalog),
    ):
        response.headers["Cache-Control"] = "no-store"
        return [cat.summary(i) for i in cat.sample_ids(rng, limit)]

    @app.get("/games/{game_id}", response_model=GameDetail)
    def game(game_id: int, cat: Catalog = Depends(get_catalog)):
        require_game(game_id, cat)
        return cat.detail(game_id)

    @app.get("/games/{game_id}/neighbors", response_model=NeighborPage)
    def neighbors(
        game_id: int,
        types: list[EdgeType] = Query(default=list(EDGE_TYPES)),
        limit: int = Query(25, ge=1, le=100),
        offset: int = Query(0, ge=0),
        cat: Catalog = Depends(get_catalog),
    ):
        require_game(game_id, cat)
        return cat.neighbors(game_id, list(types), limit, offset)

    @app.get("/games/{game_id}/recommendations", response_model=list[Recommendation])
    def recommendations(
        game_id: int,
        k: int = Query(10, ge=1, le=25),
        weights: tuple[float, float, float] = Depends(edge_weights),
        cat: Catalog = Depends(get_catalog),
    ):
        require_game(game_id, cat)
        return cat.recommendations(game_id, k, weights)

    @app.get("/games/{game_id}/explain/{other_id}", response_model=Explanation)
    def explain(
        game_id: int,
        other_id: int,
        weights: tuple[float, float, float] = Depends(edge_weights),
        cat: Catalog = Depends(get_catalog),
    ):
        require_game(game_id, cat)
        require_game(other_id, cat)
        return cat.explain(game_id, other_id, weights)

    return app


app = create_app()
