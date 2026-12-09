"""Unit tests for URL validation, path sanitization, secret exclusion, parsing, chunking, and citations."""

import pytest

from app.core.security import (
    detect_language,
    is_excluded_path,
    is_supported_source_file,
    parse_and_validate_github_url,
    sanitize_repo_path,
)
from app.parsers.code_parser import build_dependency_graph, parse_js_ts, parse_python
from app.rag.chunker import chunk_source_file
from app.rag.gemini_provider import validate_citations


def test_valid_github_urls():
    owner, repo, canonical = parse_and_validate_github_url("https://github.com/fastapi/fastapi")
    assert owner == "fastapi"
    assert repo == "fastapi"
    assert canonical == "https://github.com/fastapi/fastapi"

    owner2, repo2, canonical2 = parse_and_validate_github_url("https://github.com/stdlib-js/stdlib.git")
    assert owner2 == "stdlib-js"
    assert repo2 == "stdlib"
    assert canonical2 == "https://github.com/stdlib-js/stdlib"


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "http://github.com/owner/repo",
        "https://gitlab.com/owner/repo",
        "https://127.0.0.1/owner/repo",
        "https://localhost:8000/owner/repo",
        "https://user:pass@github.com/owner/repo",
        "https://github.com/onlyowner",
        "https://github.com/../etc/passwd",
        "file:///etc/passwd",
    ],
)
def test_invalid_github_urls_rejected(bad_url):
    with pytest.raises(ValueError):
        parse_and_validate_github_url(bad_url)


def test_path_traversal_and_secret_exclusion():
    assert sanitize_repo_path("src/app/main.py") == "src/app/main.py"
    assert sanitize_repo_path("../secrets.txt") is None
    assert sanitize_repo_path("/etc/passwd") is None
    assert sanitize_repo_path("a\x00b") is None

    assert is_excluded_path(".env") is True
    assert is_excluded_path("backend/.env.local") is True
    assert is_excluded_path("certs/server.pem") is True
    assert is_excluded_path("keys/private.key") is True
    assert is_excluded_path("node_modules/react/index.js") is True
    assert is_excluded_path("dist/bundle.js") is True
    assert is_excluded_path("assets/logo.png") is True
    assert is_excluded_path("src/index.ts") is False

    assert is_supported_source_file("src/index.ts") is True
    assert is_supported_source_file("node_modules/pkg/index.js") is False
    assert detect_language("app/main.py") == "Python"
    assert detect_language("components/Button.tsx") == "TypeScript"


def test_python_and_js_parsing_and_graph():
    py_code = """
import os
from app.core import config

class Analyzer:
    def run(self):
        return True
"""
    py_res = parse_python(py_code)
    assert "os" in py_res.imports
    assert "app.core" in py_res.imports
    assert any(s.name == "Analyzer" and s.kind == "class" for s in py_res.symbols)
    assert any(s.name == "run" and s.kind == "function" for s in py_res.symbols)

    js_code = """
import React from 'react';
import { Button } from './Button';

export function Dashboard() {
  return null;
}
"""
    js_res = parse_js_ts(js_code)
    assert "react" in js_res.imports
    assert "./Button" in js_res.imports
    assert any(s.name == "Dashboard" and s.kind == "function" for s in js_res.symbols)

    nodes, edges = build_dependency_graph(
        [
            {"path": "src/Dashboard.tsx", "language": "TypeScript", "imports": ["react", "./Button"]},
            {"path": "src/Button.tsx", "language": "TypeScript", "imports": []},
        ]
    )
    node_keys = {n["node_key"] for n in nodes}
    assert "src/Dashboard.tsx" in node_keys
    assert "src/Button.tsx" in node_keys
    assert "ext:react" in node_keys
    assert any(e["edge_type"] == "internal" and e["target_key"] == "src/Button.tsx" for e in edges)
    assert any(e["edge_type"] == "external" and e["target_key"] == "ext:react" for e in edges)


def test_chunking_and_citation_validation():
    long_content = "\n".join(f"line_{i} = {i}" for i in range(1, 160))
    chunks = chunk_source_file(
        file_path="src/big.py",
        language="Python",
        content=long_content,
        symbols=[{"name": "func_a", "kind": "function", "line": 10}],
        max_lines_per_chunk=80,
        overlap_lines=10,
    )
    assert len(chunks) >= 2
    assert chunks[0].start_line == 1
    assert chunks[0].end_line == 80
    assert chunks[0].symbol_name == "func_a"

    answer = "Check [src/big.py:10-25] and ignore [fake/nonexistent.py:1-5]."
    citations = validate_citations(
        answer_text=answer,
        files_line_counts={"src/big.py": 159},
        repo_html_url="https://github.com/org/repo",
        commit_sha="abc1234",
    )
    assert len(citations) == 1
    assert citations[0].file_path == "src/big.py"
    assert citations[0].start_line == 10
    assert citations[0].end_line == 25
    assert citations[0].github_url == "https://github.com/org/repo/blob/abc1234/src/big.py#L10-L25"
