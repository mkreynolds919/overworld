import random


def test_random_endpoint_returns_a_representative(client, catalog):
    r = client.get("/games/random")
    assert (
        r.status_code == 200
    )  # a 422 here means the route is registered after /games/{game_id}
    assert r.json()["id"] in set(catalog.representatives.index)
    assert r.headers["cache-control"] == "no-store"


def test_pool_of_one_is_the_most_rated_game(catalog):
    reps = catalog.representatives
    top = catalog.random_id(random.Random(0), pool=1)
    assert reps.loc[top, "total_rating_count"] == reps["total_rating_count"].max()


def test_same_seed_same_games(catalog):
    a, b = random.Random(7), random.Random(7)
    assert [catalog.random_id(a) for _ in range(5)] == [
        catalog.random_id(b) for _ in range(5)
    ]


def test_never_picks_a_non_representative(catalog):
    rng = random.Random(1)
    reps = set(catalog.representatives.index)
    assert all(catalog.random_id(rng) in reps for _ in range(200))

import random


def test_sample_ids_are_distinct_and_from_the_pool(catalog):
    ids = catalog.sample_ids(random.Random(0), 3, pool=5)
    assert len(ids) == len(set(ids)) == 3
    assert set(ids) <= {int(i) for i in catalog.representatives.index[:5]}


def test_sample_ids_caps_at_pool_size(catalog):
    assert len(catalog.sample_ids(random.Random(0), 50, pool=2)) == 2


def test_sample_ids_same_seed_same_answer(catalog):
    a = catalog.sample_ids(random.Random(7), 3, pool=5)
    b = catalog.sample_ids(random.Random(7), 3, pool=5)
    assert a == b


def test_featured_endpoint(client):
    res = client.get("/games/featured", params={"limit": 2})
    assert res.status_code == 200
    assert res.headers["cache-control"] == "no-store"
    games = res.json()
    assert len(games) == 2
    assert {"id", "display_name", "year", "cover_url"} <= games[0].keys()


def test_featured_rejects_bad_limits(client):
    assert client.get("/games/featured", params={"limit": 0}).status_code == 422
    assert client.get("/games/featured", params={"limit": 49}).status_code == 422