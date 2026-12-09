from fastapi.testclient import TestClient

from overworld.api.app import create_app
from overworld.config import cors_origins

DEV = "http://localhost:5173"


def make_client(catalog):
    return TestClient(create_app(catalog, cors_origins=[DEV]))


def test_allowed_origin_gets_header(catalog):
    r = make_client(catalog).get("/health", headers={"Origin": DEV})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == DEV


def test_unknown_origin_gets_no_header(catalog):
    r = make_client(catalog).get("/health", headers={"Origin": "https://evil.example"})
    assert r.status_code == 200  # the server still answers; the browser blocks the read
    assert "access-control-allow-origin" not in r.headers


def test_preflight_allows_get_only(catalog):
    client = make_client(catalog)
    ok = client.options(
        "/health", headers={"Origin": DEV, "Access-Control-Request-Method": "GET"}
    )
    bad = client.options(
        "/health", headers={"Origin": DEV, "Access-Control-Request-Method": "DELETE"}
    )
    assert ok.status_code == 200
    assert bad.status_code == 400


def test_origins_from_env(monkeypatch):
    monkeypatch.setenv(
        "OVERWORLD_CORS_ORIGINS", " https://a.example/ , https://b.example "
    )
    assert cors_origins() == ["https://a.example", "https://b.example"]


def test_origins_default(monkeypatch):
    monkeypatch.delenv("OVERWORLD_CORS_ORIGINS", raising=False)
    assert cors_origins() == [DEV]
