import pandas as pd
import pytest
from fastapi.testclient import TestClient

from overworld.api.app import create_app
from overworld.api.catalog import Catalog


@pytest.fixture
def catalog():
    games = pd.DataFrame(
        {
            "name": [
                "Bloodborne",
                "Dark Souls",
                "Dark Souls Remastered",
                "Forza",
                "Elden Ring",
            ],
            "display_name": [
                "Bloodborne (2015)",
                "Dark Souls (2011)",
                "Dark Souls Remastered (2018)",
                "Forza",
                "Elden Ring (2022)",
            ],
            "year": [2015, 2011, 2018, None, 2022],
            "total_rating_count": [3000, 2500, 900, 50, 2800],
            "parent_game": [None, None, 2, None, None],
            "platforms": [["PS4"], ["PS3"], ["PS4"], ["Xbox"], ["PS5"]],
            "genres": [["RPG"], ["RPG"], ["RPG"], ["Racing"], ["RPG"]],
            "themes": [["Horror"], ["Fantasy"], ["Fantasy"], [], ["Fantasy"]],
            "series": [[], ["dark souls"], ["dark souls"], [], []],
            "developers": [["FromSoftware"]] * 3 + [["Turn 10"], ["FromSoftware"]],
            "cover_image_id": ["co1", "co2", None, "co4", "co5"],
            "summary": ["A gothic hunt.", None, None, None, None],
        },
        index=pd.Index([1, 2, 3, 4, 5], name="id"),
    )
    edges = pd.DataFrame(
        [
            (1, 2, "developer", 0.4),
            (1, 3, "developer", 0.4),  # same family as 2: collapses onto 2
            (1, 3, "content", 0.1),
            (2, 3, "version", 1.0),  # inside one family: disappears
            (1, 4, "content", 0.05),
            (4, 5, "content", 0.3),  # Elden Ring is two hops from Bloodborne
        ],
        columns=["src", "dst", "type", "weight"],
    )
    return Catalog(games, edges)


@pytest.fixture
def client(catalog):
    return TestClient(create_app(catalog))
