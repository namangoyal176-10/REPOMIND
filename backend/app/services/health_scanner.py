"""Repository Health, Secret Hygiene, and OSV.dev Vulnerability Scanner."""

import re
from typing import Any, Dict, List, Optional

import httpx

_SECRET_PATTERNS = [
    ("AWS Access Key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("GitHub Token", re.compile(r"gh[po]_[A-Za-z0-9]{36}")),
    ("Private Key Header", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("Google API Key", re.compile(r"AIza[0-9A-Za-z\-_]{35}")),
]


def _mask_secret(raw: str) -> str:
    if len(raw) <= 8:
        return "****"
    return f"{raw[:4]}...{raw[-4:]}"


def scan_source_secrets(source_rows: List[tuple]) -> List[Dict[str, Any]]:
    """Scan analyzed source files for accidental secret patterns (always masked)."""
    findings: List[Dict[str, Any]] = []
    for path, content in source_rows:
        if not content:
            continue
        for line_no, line in enumerate(content.splitlines(), start=1):
            for label, pattern in _SECRET_PATTERNS:
                m = pattern.search(line)
                if m:
                    findings.append(
                        {
                            "file_path": path,
                            "line": line_no,
                            "kind": label,
                            "masked_preview": _mask_secret(m.group(0)),
                        }
                    )
                    if len(findings) >= 20:
                        return findings
    return findings


async def query_osv_vulnerabilities(
    dependencies: List[str],
    primary_language: Optional[str],
) -> tuple[bool, List[Dict[str, Any]]]:
    """Query OSV.dev batch API for known vulnerabilities in manifest dependencies."""
    if not dependencies:
        return True, []

    ecosystem = "PyPI"
    if primary_language and primary_language.lower() in {"javascript", "typescript"}:
        ecosystem = "npm"

    # Strip version specifiers for package-level lookup (up to 25 packages)
    clean_names: List[str] = []
    for dep in dependencies[:25]:
        pkg = re.split(r"[=<>!~@;\s\[]", dep.strip(), maxsplit=1)[0]
        if pkg and pkg not in clean_names:
            clean_names.append(pkg)

    if not clean_names:
        return True, []

    queries = [{"package": {"name": name, "ecosystem": ecosystem}} for name in clean_names]
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post("https://api.osv.dev/v1/querybatch", json={"queries": queries})
            if resp.status_code != 200:
                return False, []
            results = resp.json().get("results", [])
    except Exception:
        return False, []

    vulns: List[Dict[str, Any]] = []
    for pkg_name, res in zip(clean_names, results):
        for v in (res.get("vulns") or [])[:3]:
            vid = v.get("id", "")
            vulns.append(
                {
                    "package": pkg_name,
                    "ecosystem": ecosystem,
                    "id": vid,
                    "summary": v.get("summary") or "Known vulnerability reported in OSV advisory database.",
                    "advisory_url": f"https://osv.dev/vulnerability/{vid}" if vid else None,
                }
            )
            if len(vulns) >= 20:
                return True, vulns
    return True, vulns


def compute_health_score(
    *,
    has_readme: bool,
    has_license: bool,
    has_contributing: bool,
    has_tests: bool,
    has_ci: bool,
    circular_count: int,
    large_file_count: int,
    total_analyzed_files: int,
    secret_findings_count: int,
    osv_vulns_count: int,
) -> tuple[int, List[Dict[str, Any]]]:
    """Compute an explainable 0-100 health score from documented static metrics."""
    breakdown: List[Dict[str, Any]] = []

    doc_pts = (10 if has_readme else 0) + (10 if has_license else 0) + (5 if has_contributing else 0)
    breakdown.append(
        {
            "category": "Documentation & Community",
            "score": doc_pts,
            "max_score": 25,
            "detail": f"README: {'yes' if has_readme else 'no'}, License: {'yes' if has_license else 'no'}, Contributing: {'yes' if has_contributing else 'no'}",
        }
    )

    test_pts = (15 if has_tests else 0) + (10 if has_ci else 0)
    breakdown.append(
        {
            "category": "Testing & CI/CD",
            "score": test_pts,
            "max_score": 25,
            "detail": f"Tests: {'detected' if has_tests else 'missing'}, CI workflows: {'detected' if has_ci else 'missing'}",
        }
    )

    cycle_pts = max(0, 15 - circular_count * 3)
    ratio = (large_file_count / max(1, total_analyzed_files))
    size_pts = 10 if ratio <= 0.15 else (5 if ratio <= 0.35 else 2)
    mod_pts = cycle_pts + size_pts
    breakdown.append(
        {
            "category": "Architecture & Modularity",
            "score": mod_pts,
            "max_score": 25,
            "detail": f"{circular_count} circular import cycle(s); {large_file_count} large file(s) >400 lines",
        }
    )

    sec_pts = (15 if secret_findings_count == 0 else max(0, 15 - secret_findings_count * 5)) + max(
        0, 10 - osv_vulns_count * 2
    )
    breakdown.append(
        {
            "category": "Security & Dependencies",
            "score": sec_pts,
            "max_score": 25,
            "detail": f"{secret_findings_count} secret pattern match(es); {osv_vulns_count} OSV advisory match(es)",
        }
    )

    total = doc_pts + test_pts + mod_pts + sec_pts
    return total, breakdown
