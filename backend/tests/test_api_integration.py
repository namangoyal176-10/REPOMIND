"""FastAPI endpoint tests using TestClient and SQLite."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "ai_enabled" in data
    assert "database_type" in data


def test_analyze_rejects_invalid_url(client):
    resp = client.post(
        "/api/v1/repositories/analyze",
        json={"url": "https://evil.com/owner/repo"},
    )
    assert resp.status_code == 400
    assert "github.com" in resp.json()["detail"].lower()


def test_nonexistent_analysis_returns_404(client):
    resp = client.get("/api/v1/analyses/nonexistent-id/overview")
    assert resp.status_code == 404


def test_list_analyses_returns_list(client):
    resp = client.get("/api/v1/analyses")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)
