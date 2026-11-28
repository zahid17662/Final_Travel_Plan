from contextlib import contextmanager
from types import SimpleNamespace

from fastapi.testclient import TestClient

import app.main as app_main
from app.main import app

client = TestClient(app)

class _FakePool:
    """Stands in for the psycopg pool so /health is tested without a database."""

    def __init__(self, fail: bool):
        self._fail = fail

    @contextmanager
    def connection(self, timeout=None):
        if self._fail:
            raise ConnectionError("database down")
        yield SimpleNamespace(execute=lambda *_a, **_k: None)


def test_healthcheck(monkeypatch):
    monkeypatch.setattr(app_main, "pool", _FakePool(fail=False))
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "database": "connected", "version": "1.0.0"}


def test_healthcheck_returns_503_when_database_is_down(monkeypatch):
    monkeypatch.setattr(app_main, "pool", _FakePool(fail=True))
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json()["database"] == "unreachable"

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "Modular Monolith" in data["service"]

def test_docs_available():
    response = client.get("/docs")
    assert response.status_code == 200
