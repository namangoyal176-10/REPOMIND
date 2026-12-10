"""Tests for RepoMind v2 features: OAuth session security, Health/Secret scanner, and new API endpoints."""

from fastapi.testclient import TestClient

from app.core.auth import sign_payload, verify_token
from app.main import app
from app.services.health_scanner import compute_health_score, scan_source_secrets

client = TestClient(app)


def test_session_token_sign_verify_and_tamper_rejection():
    token = sign_payload({"login": "octocat", "name": "The Octocat"})
    decoded = verify_token(token)
    assert decoded is not None
    assert decoded["login"] == "octocat"

    # Tampered signature must fail
    tampered = token[:-4] + ("0000" if not token.endswith("0000") else "1111")
    assert verify_token(tampered) is None

    # Expired token must fail
    expired = sign_payload({"login": "octocat"}, ttl_seconds=-10)
    assert verify_token(expired) is None


def test_auth_endpoints_safe_behavior():
    res = client.get("/api/v1/auth/status")
    assert res.status_code == 200
    body = res.json()
    assert "oauth_enabled" in body
    assert body["authenticated"] is False

    repos_res = client.get("/api/v1/auth/repos")
    assert repos_res.status_code == 401


def test_secret_hygiene_scanner_masks_values():
    fake_aws = "AKIA" + "IOSFODNN7EXAMPLE"
    findings = scan_source_secrets([("config.py", f'AWS_KEY = "{fake_aws}"\n')])
    assert len(findings) == 1
    assert findings[0]["kind"] == "AWS Access Key"
    # Full secret must never appear in masked preview
    assert fake_aws not in findings[0]["masked_preview"]
    assert "..." in findings[0]["masked_preview"]


def test_health_score_deterministic_breakdown():
    score, breakdown = compute_health_score(
        has_readme=True,
        has_license=True,
        has_contributing=True,
        has_tests=True,
        has_ci=True,
        circular_count=0,
        large_file_count=0,
        total_analyzed_files=20,
        secret_findings_count=0,
        osv_vulns_count=0,
    )
    assert score == 100
    assert len(breakdown) == 4

    penalized, _ = compute_health_score(
        has_readme=False,
        has_license=False,
        has_contributing=False,
        has_tests=False,
        has_ci=False,
        circular_count=3,
        large_file_count=10,
        total_analyzed_files=20,
        secret_findings_count=1,
        osv_vulns_count=2,
    )
    assert penalized < 40


def test_v2_endpoints_return_404_for_missing_analysis():
    for path in (
        "/api/v1/analyses/missing-id/insights",
        "/api/v1/analyses/missing-id/health-scan",
        "/api/v1/analyses/missing-id/pulls",
        "/api/v1/analyses/missing-id/contributors",
    ):
        r = client.get(path)
        assert r.status_code == 404
