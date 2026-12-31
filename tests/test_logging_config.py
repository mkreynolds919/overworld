import json
import logging
from pathlib import Path

from uvicorn.logging import AccessFormatter

CONFIG = Path(__file__).resolve().parents[1] / "logging.json"


def access_line(client: str, path: str) -> str:
    fmt = json.loads(CONFIG.read_text())["formatters"]["access"]["fmt"]
    formatter = AccessFormatter(fmt=fmt, use_colors=False)
    # The same arguments uvicorn passes when it logs a request.
    record = logging.LogRecord(
        "uvicorn.access", logging.INFO, __file__, 0,
        '%s - "%s %s HTTP/%s" %d', (client, "GET", path, "1.1", 200), None,
    )
    return formatter.format(record)


def test_access_log_leaves_out_the_client_address():
    line = access_line("129.244.19.88:0", "/games/search?q=zelda")
    assert "129.244" not in line


def test_access_log_keeps_the_request_and_status():
    line = access_line("129.244.19.88:0", "/games/search?q=zelda")
    assert '"GET /games/search?q=zelda HTTP/1.1"' in line
    assert "200" in line