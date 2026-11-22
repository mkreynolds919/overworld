from overworld.graph.games_table import build_games_table, flatten_game, release_year

GTA = {
    "id": 1020,
    "name": "Grand Theft Auto V",
    "first_release_date": 1379376000,
    "game_type": 0,
    "franchises": [{"id": 493, "name": "Grand Theft Auto"}],
    "collections": [{"id": 847, "name": "Grand Theft Auto"}],
    "involved_companies": [
        {"company": {"name": "Take-Two Interactive"}, "developer": False},
        {"company": {"name": "Rockstar North"}, "developer": True},
    ],
    "genres": [{"name": "Shooter"}, {"name": "Racing"}],
    "cover": {"image_id": "co2lbd"},
}


def test_flatten_dedupes_series_and_keeps_only_developers():
    row = flatten_game(GTA)
    assert row["series"] == ["grand theft auto"]
    assert row["developers"] == ["Rockstar North"]
    assert row["display_name"] == "Grand Theft Auto V (2013)"
    assert row["cover_image_id"] == "co2lbd"


def test_flatten_handles_missing_fields():
    row = flatten_game({"id": 1, "name": "Bare Game"})
    assert row["display_name"] == "Bare Game"
    assert row["series"] == [] and row["developers"] == [] and row["themes"] == []
    assert row["cover_image_id"] is None and row["year"] is None


def test_release_year_uses_utc():
    assert release_year(1704067200) == 2024  # 2024-01-01 00:00 UTC


def test_table_drops_duplicate_ids():
    df = build_games_table([GTA, GTA, {"id": 2, "name": "Other"}])
    assert len(df) == 2
    assert df.loc[1020, "name"] == "Grand Theft Auto V"


from overworld.graph.games_table import normalize_series


def test_normalize_series_merges_punctuation_variants():
    assert normalize_series("Vampire: The Masquerade") == normalize_series(
        "vampire the masquerade"
    )
    assert (
        normalize_series("Vampire: The Masquerade – Bloodlines")
        == "vampire the masquerade bloodlines"
    )
    assert normalize_series("Dungeons & Dragons") == "dungeons dragons"


from overworld.graph.games_table import series_keys


def test_normal_game_uses_franchises_and_collections():
    assert series_keys(["Grand Theft Auto"], ["Grand Theft Auto"]) == [
        "grand theft auto"
    ]


def test_crossover_uses_only_collections():
    franchises = ["Mario", "Zelda", "Metroid", "Kirby", "Pokemon"]
    assert series_keys(franchises, ["Super Smash Bros."]) == ["super smash bros"]


def test_crossover_without_collections_has_no_series():
    assert series_keys(["A", "B", "C", "D"], []) == []


import json

from overworld.graph.games_table import load_summaries


def test_load_summaries_converts_keys_and_tolerates_missing_file(tmp_path):
    path = tmp_path / "summaries.json"
    assert load_summaries(path) == {}
    path.write_text(json.dumps({"1942": "Monster hunting."}))
    assert load_summaries(path) == {1942: "Monster hunting."}
