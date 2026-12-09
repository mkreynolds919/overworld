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
