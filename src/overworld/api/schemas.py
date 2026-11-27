from pydantic import BaseModel


class GameSummary(BaseModel):
    id: int
    display_name: str
    year: int | None
    cover_url: str | None


class Version(BaseModel):
    id: int
    display_name: str


class GameDetail(GameSummary):
    name: str
    platforms: list[str]
    genres: list[str]
    themes: list[str]
    series: list[str]
    developers: list[str]
    versions: list[Version]
    summary: str | None


class Health(BaseModel):
    status: str
    games: int


class Neighbor(GameSummary):
    weight: float  # total across enabled edge types
    edges: dict[str, float]  # per type, for line colors and hover text


class NeighborPage(BaseModel):
    total: int
    offset: int
    neighbors: list[Neighbor]


class Recommendation(GameSummary):
    strength: float  # 1.0 for top pick, sets how faded the line is


class ShareGroup(BaseModel):
    type: str  # series | developer | content: lets the UI color items by edge type
    items: list[str]


class Explanation(BaseModel):
    shares: list[ShareGroup]
    connected_through: GameSummary | None
