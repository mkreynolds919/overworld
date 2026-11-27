import pandas as pd
import pytest
from fastapi.testclient import TestClient

from overworld.api.app import create_app
from overworld.api.catalog import Catalog


@pytest.fixture
def client():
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
    return TestClient(create_app(Catalog(games, edges)))


def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "games": 5}


def test_search_returns_one_game_per_family(client):
    names = [
        g["display_name"]
        for g in client.get("/games/search", params={"q": "dark"}).json()
    ]
    assert names == ["Dark Souls (2011)"]  # the remaster is the same family


def test_search_is_case_insensitive(client):
    assert len(client.get("/games/search", params={"q": "BLOOD"}).json()) == 1


def test_detail_lists_all_versions_oldest_first(client):
    body = client.get("/games/2").json()
    assert [v["id"] for v in body["versions"]] == [2, 3]
    assert body["cover_url"].endswith("/co2.jpg")


def test_missing_year_and_cover_become_null(client):
    assert client.get("/games/4").json()["year"] is None
    assert client.get("/games/3").json()["cover_url"] is None


def test_unknown_game_is_404(client):
    assert client.get("/games/999").status_code == 404


def test_bad_inputs_are_422(client):
    assert client.get("/games/search", params={"q": ""}).status_code == 422
    assert client.get("/games/search", params={"q": "a", "limit": 0}).status_code == 422
    assert client.get("/games/abc").status_code == 422


def test_detail_includes_summary_or_null(client):
    assert client.get("/games/1").json()["summary"] == "A gothic hunt."
    assert client.get("/games/4").json()["summary"] is None


def test_neighbors_collapse_families_and_sum_types(client):
    body = client.get("/games/1/neighbors").json()
    assert body["total"] == 2
    first = body["neighbors"][0]
    assert first["id"] == 2  # Dark Souls, not the Remaster
    assert first["weight"] == pytest.approx(0.5)  # developer 0.4 + content 0.1
    assert first["edges"] == {
        "developer": pytest.approx(0.4),
        "content": pytest.approx(0.1),
    }


def test_neighbors_of_a_version_are_its_familys(client):
    assert [n["id"] for n in client.get("/games/3/neighbors").json()["neighbors"]] == [
        1
    ]


def test_neighbors_filter_by_type_and_page(client):
    content = client.get("/games/1/neighbors", params={"types": "content"}).json()
    assert [n["id"] for n in content["neighbors"]] == [2, 4]
    page = client.get("/games/1/neighbors", params={"limit": 1, "offset": 1}).json()
    assert page["total"] == 2 and [n["id"] for n in page["neighbors"]] == [4]


def test_recommendations_skip_direct_neighbors(client):
    recs = client.get("/games/1/recommendations").json()
    assert [r["id"] for r in recs] == [5]  # 2 and 4 are already linked
    assert recs[0]["strength"] == pytest.approx(1.0)


def test_turning_off_content_removes_the_path(client):
    assert client.get("/games/1/recommendations", params={"content": 0}).json() == []


def test_bad_filter_values_are_422(client):
    assert (
        client.get("/games/1/neighbors", params={"types": "bogus"}).status_code == 422
    )
    assert (
        client.get("/games/1/recommendations", params={"series": -1}).status_code == 422
    )


def test_explain_direct_edge_lists_shares_without_bridge(client):
    body = client.get("/games/1/explain/2").json()
    assert body["shares"] == [
        {"type": "developer", "items": ["FromSoftware"]},
        {"type": "content", "items": ["RPG"]},
    ]
    assert body["connected_through"] is None  # 1 and 2 are directly linked


def test_explain_recommendation_names_the_bridge(client):
    body = client.get("/games/1/explain/5").json()  # Bloodborne -> Elden Ring
    assert body["connected_through"]["id"] == 4  # only route: through Forza


def test_explain_respects_edge_filters(client):
    body = client.get("/games/1/explain/5", params={"content": 0}).json()
    assert body["connected_through"] is None  # the route was content edges


def test_explain_unknown_game_is_404(client):
    assert client.get("/games/1/explain/999").status_code == 404
