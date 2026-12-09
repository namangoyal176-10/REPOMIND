"""12-stage repository analysis pipeline with bounded resource limits and caching."""

import asyncio
import posixpath
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import db_session
from app.core.security import (
    detect_language,
    is_excluded_path,
    is_supported_source_file,
    parse_and_validate_github_url,
    sanitize_repo_path,
)
from app.models.db_models import (
    ChunkEmbedding,
    CodeChunk,
    DependencyEdge,
    DependencyNode,
    Repository,
    RepositoryAnalysis,
    SourceFile,
)
from app.parsers.code_parser import (
    build_dependency_graph,
    extract_manifest_dependencies,
    parse_source_file,
)
from app.rag.chunker import chunk_source_file
from app.rag.gemini_provider import GeminiAIProvider, cosine_similarity
from app.services.github_client import GitHubAPIError, GitHubClient


def _prioritize_tree_files(blobs: List[Dict[str, Any]], max_files: int) -> List[Dict[str, Any]]:
    """Prioritize READMEs, manifests, entry points, and source code files within resource limits."""
    priority_names = {
        "readme.md",
        "readme",
        "package.json",
        "pyproject.toml",
        "requirements.txt",
        "go.mod",
        "cargo.toml",
        "dockerfile",
        "main.py",
        "app.py",
        "index.ts",
        "index.tsx",
        "index.js",
        "page.tsx",
        "layout.tsx",
    }

    def score(item: Dict[str, Any]) -> tuple:
        p = item["path"]
        lower_name = p.rsplit("/", 1)[-1].lower()
        depth = p.count("/")
        is_prio = 0 if lower_name in priority_names else 1
        is_test = 1 if ("test" in p.lower() or "spec" in p.lower()) else 0
        return (is_prio, is_test, depth, len(p))

    sorted_blobs = sorted(blobs, key=score)
    return sorted_blobs[:max_files]


def build_file_tree(
    tree_items: List[Dict[str, Any]], analyzed_paths: set[str]
) -> List[Dict[str, Any]]:
    """Convert flat GitHub tree entries into a nested directory tree."""
    root: Dict[str, Any] = {"children": {}}

    for item in tree_items:
        path = sanitize_repo_path(item.get("path", ""))
        if not path or is_excluded_path(path):
            continue
        item_type = item.get("type", "blob")
        parts = path.split("/")
        current = root
        for idx, part in enumerate(parts):
            is_last = idx == len(parts) - 1
            sub_path = "/".join(parts[: idx + 1])
            if part not in current["children"]:
                node_type = "file" if (is_last and item_type == "blob") else "dir"
                current["children"][part] = {
                    "name": part,
                    "path": sub_path,
                    "type": node_type,
                    "language": detect_language(sub_path) if node_type == "file" else None,
                    "size_bytes": item.get("size") if node_type == "file" else None,
                    "analyzed": sub_path in analyzed_paths if node_type == "file" else False,
                    "children": {} if node_type == "dir" else None,
                }
            current = current["children"][part]

    def serialize(node_dict: Dict[str, Any]) -> List[Dict[str, Any]]:
        items = list(node_dict.values())
        items.sort(key=lambda x: (0 if x["type"] == "dir" else 1, x["name"].lower()))
        result = []
        for it in items:
            copy_it = dict(it)
            if copy_it["children"] is not None:
                copy_it["children"] = serialize(copy_it["children"])
            result.append(copy_it)
        return result

    return serialize(root["children"])


async def start_or_get_analysis(
    db: Session, raw_url: str, force_refresh: bool = False
) -> tuple[RepositoryAnalysis, str, bool]:
    """Validate URL, check GitHub metadata + commit SHA, return cached or start new analysis."""
    owner, repo_name, canonical_url = parse_and_validate_github_url(raw_url)
    gh = GitHubClient()

    repo_meta = await gh.get_repository(owner, repo_name)
    default_branch = repo_meta.get("default_branch") or "main"
    commit_sha = await gh.get_branch_sha(owner, repo_name, default_branch)

    # Upsert Repository record
    repo_record = db.execute(
        select(Repository).where(Repository.full_name == f"{owner}/{repo_name}")
    ).scalar_one_or_none()

    license_info = repo_meta.get("license") or {}
    license_name = license_info.get("spdx_id") or license_info.get("name")

    if repo_record is None:
        repo_record = Repository(
            owner=owner,
            name=repo_name,
            full_name=f"{owner}/{repo_name}",
            html_url=canonical_url,
            description=repo_meta.get("description"),
            default_branch=default_branch,
            primary_language=repo_meta.get("language"),
            license_name=license_name,
            stars_count=repo_meta.get("stargazers_count", 0),
            forks_count=repo_meta.get("forks_count", 0),
            open_issues_count=repo_meta.get("open_issues_count", 0),
            is_archived=bool(repo_meta.get("archived", False)),
            repo_created_at=repo_meta.get("created_at"),
            repo_updated_at=repo_meta.get("updated_at"),
        )
        db.add(repo_record)
        db.flush()
    else:
        repo_record.description = repo_meta.get("description")
        repo_record.default_branch = default_branch
        repo_record.primary_language = repo_meta.get("language")
        repo_record.license_name = license_name
        repo_record.stars_count = repo_meta.get("stargazers_count", 0)
        repo_record.forks_count = repo_meta.get("forks_count", 0)
        repo_record.open_issues_count = repo_meta.get("open_issues_count", 0)
        repo_record.is_archived = bool(repo_meta.get("archived", False))
        repo_record.repo_updated_at = repo_meta.get("updated_at")
        db.flush()

    # Check cache by (repository_id, commit_sha)
    existing = db.execute(
        select(RepositoryAnalysis).where(
            RepositoryAnalysis.repository_id == repo_record.id,
            RepositoryAnalysis.commit_sha == commit_sha,
        )
    ).scalar_one_or_none()

    if existing and existing.status == "completed" and not force_refresh:
        db.commit()
        return existing, repo_record.full_name, True

    if existing:
        db.delete(existing)
        db.commit()

    analysis = RepositoryAnalysis(
        repository_id=repo_record.id,
        commit_sha=commit_sha,
        branch=default_branch,
        status="processing",
        progress_stage="Retrieving repository file tree",
        progress_percent=15,
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    return analysis, repo_record.full_name, False


async def run_analysis_pipeline(analysis_id: str, owner: str, repo_name: str, commit_sha: str) -> None:
    """Execute stages 4-12 of the repository analysis pipeline in the background."""
    settings = get_settings()
    gh = GitHubClient()
    ai = GeminiAIProvider()

    def _update_progress(stage: str, percent: int) -> None:
        with db_session() as db:
            an = db.get(RepositoryAnalysis, analysis_id)
            if an:
                an.progress_stage = stage
                an.progress_percent = percent

    try:
        # Stage 4: Fetch file tree & languages
        languages_bytes = await gh.get_languages(owner, repo_name)
        raw_tree = await gh.get_tree(owner, repo_name, commit_sha)

        blobs = [
            item
            for item in raw_tree
            if item.get("type") == "blob"
            and item.get("path")
            and is_supported_source_file(item["path"])
            and (item.get("size") or 0) <= settings.max_file_size_bytes
        ]

        total_tree_files = sum(1 for item in raw_tree if item.get("type") == "blob")
        selected_blobs = _prioritize_tree_files(blobs, settings.max_source_files)
        is_partial = len(blobs) > len(selected_blobs)

        _update_progress(f"Fetching {len(selected_blobs)} source files", 35)

        # Stage 6: Bounded concurrent file download
        sem = asyncio.Semaphore(10)
        fetched_files: List[Dict[str, Any]] = []
        total_bytes = 0

        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            async def fetch_one(blob: Dict[str, Any]) -> Optional[Dict[str, Any]]:
                path = sanitize_repo_path(blob["path"])
                if not path:
                    return None
                async with sem:
                    content = await gh.get_file_content(client, owner, repo_name, path, commit_sha)
                if content is None:
                    return None
                return {
                    "path": path,
                    "size_bytes": len(content.encode("utf-8", errors="ignore")),
                    "content": content,
                    "language": detect_language(path),
                }

            results = await asyncio.gather(*(fetch_one(b) for b in selected_blobs))

        for item in results:
            if item is None:
                continue
            if total_bytes + item["size_bytes"] > settings.max_total_source_bytes:
                is_partial = True
                break
            total_bytes += item["size_bytes"]
            fetched_files.append(item)

        _update_progress("Parsing source code and extracting dependencies", 60)

        # Stage 7 & 8: Static parsing & dependency graph
        parsed_records: List[Dict[str, Any]] = []
        files_by_path: Dict[str, str] = {}
        dir_counter: Counter = Counter()
        readme_content: Optional[str] = None

        for f in fetched_files:
            path = f["path"]
            content = f["content"]
            lang = f["language"]
            files_by_path[path] = content

            if path.lower() in {"readme.md", "readme"} and readme_content is None:
                readme_content = content[:30000]

            top_dir = path.split("/")[0] if "/" in path else "(root)"
            dir_counter[top_dir] += 1

            parsed = parse_source_file(path, lang, content)
            parsed_records.append(
                {
                    "path": path,
                    "name": path.rsplit("/", 1)[-1],
                    "directory": posixpath.dirname(path) or ".",
                    "language": lang,
                    "size_bytes": f["size_bytes"],
                    "line_count": len(content.splitlines()),
                    "content": content,
                    "symbols": [{"name": s.name, "kind": s.kind, "line": s.line} for s in parsed.symbols],
                    "imports": parsed.imports,
                }
            )

        frameworks, manifest_deps = extract_manifest_dependencies(files_by_path)
        graph_nodes, graph_edges = build_dependency_graph(parsed_records)

        _update_progress("Chunking source code for RAG search", 75)

        # Stage 9: Chunk source files
        all_chunks: List[tuple[str, Any]] = []
        for rec in parsed_records:
            chunks = chunk_source_file(
                file_path=rec["path"],
                language=rec["language"],
                content=rec["content"],
                symbols=rec["symbols"],
            )
            for ch in chunks:
                all_chunks.append((rec["path"], ch))

        # Stage 10: Optional AI summary & embeddings (capped at 120 chunks for speed & cost)
        ai_summary: Optional[str] = None
        embeddings_ready = False
        chunk_vectors: List[Optional[List[float]]] = [None] * len(all_chunks)

        if ai.is_available:
            _update_progress("Generating AI repository summary and embeddings", 85)
            ai_summary = ai.generate_repo_summary(
                repo_full_name=f"{owner}/{repo_name}",
                description=None,
                languages=list(languages_bytes.keys()),
                frameworks=frameworks,
                readme=readme_content,
                top_files=[r["path"] for r in parsed_records[:30]],
            )
            embed_targets = [
                f"File: {ch.file_path} (lines {ch.start_line}-{ch.end_line})\n{ch.content}"
                for _, ch in all_chunks[:120]
            ]
            vectors = ai.embed_texts(embed_targets)
            if vectors and len(vectors) == len(embed_targets):
                for idx, vec in enumerate(vectors):
                    chunk_vectors[idx] = vec
                embeddings_ready = True

        analyzed_paths = {r["path"] for r in parsed_records}
        nested_tree = build_file_tree(raw_tree, analyzed_paths)
        dir_summary = [{"name": k, "file_count": v} for k, v in dir_counter.most_common(15)]

        coverage_note = (
            f"Analyzed {len(parsed_records)} of {total_tree_files} total files "
            f"(limit: {settings.max_source_files} source files, {settings.max_total_source_bytes // (1024 * 1024)} MB)."
            if is_partial
            else f"Analyzed all {len(parsed_records)} supported source files in the repository."
        )

        # Stage 11: Persist everything in DB
        with db_session() as db:
            an = db.get(RepositoryAnalysis, analysis_id)
            if not an:
                return

            an.status = "completed"
            an.progress_stage = "Analysis complete"
            an.progress_percent = 100
            an.total_tree_files = total_tree_files
            an.analyzed_files_count = len(parsed_records)
            an.total_analyzed_bytes = total_bytes
            an.is_partial = is_partial
            an.coverage_note = coverage_note
            an.languages_json = languages_bytes
            an.detected_frameworks_json = frameworks
            an.detected_dependencies_json = manifest_deps
            an.directory_summary_json = dir_summary
            an.file_tree_json = nested_tree
            an.readme_content = readme_content
            an.ai_summary = ai_summary
            an.embeddings_ready = embeddings_ready
            an.completed_at = datetime.now(timezone.utc)

            path_to_file_id: Dict[str, str] = {}
            for rec in parsed_records:
                sf = SourceFile(
                    analysis_id=analysis_id,
                    path=rec["path"],
                    name=rec["name"],
                    directory=rec["directory"],
                    language=rec["language"],
                    size_bytes=rec["size_bytes"],
                    line_count=rec["line_count"],
                    content=rec["content"],
                    symbols_json=rec["symbols"],
                    imports_json=rec["imports"],
                )
                db.add(sf)
                db.flush()
                path_to_file_id[rec["path"]] = sf.id

            for idx, (fpath, ch) in enumerate(all_chunks):
                cc = CodeChunk(
                    analysis_id=analysis_id,
                    source_file_id=path_to_file_id[fpath],
                    file_path=ch.file_path,
                    language=ch.language,
                    start_line=ch.start_line,
                    end_line=ch.end_line,
                    symbol_name=ch.symbol_name,
                    content=ch.content,
                )
                db.add(cc)
                db.flush()
                vec = chunk_vectors[idx]
                if vec is not None:
                    db.add(
                        ChunkEmbedding(
                            analysis_id=analysis_id,
                            chunk_id=cc.id,
                            model_name=settings.embedding_model,
                            dimensions=len(vec),
                            vector_json=vec,
                        )
                    )

            for n in graph_nodes:
                db.add(DependencyNode(analysis_id=analysis_id, **n))
            for e in graph_edges:
                db.add(DependencyEdge(analysis_id=analysis_id, **e))

    except GitHubAPIError as exc:
        with db_session() as db:
            an = db.get(RepositoryAnalysis, analysis_id)
            if an:
                an.status = "failed"
                an.progress_stage = "Failed"
                an.error_message = exc.message
    except Exception as exc:
        with db_session() as db:
            an = db.get(RepositoryAnalysis, analysis_id)
            if an:
                an.status = "failed"
                an.progress_stage = "Failed"
                an.error_message = f"Unexpected analysis error: {exc}"


def search_code_chunks(
    db: Session,
    analysis_id: str,
    query: str,
    mode: str = "auto",
    language: Optional[str] = None,
    directory: Optional[str] = None,
    limit: int = 20,
) -> tuple[str, List[Dict[str, Any]]]:
    """Search code chunks using semantic vector similarity or keyword fallback."""
    stmt = select(CodeChunk).where(CodeChunk.analysis_id == analysis_id)
    if language:
        stmt = stmt.where(CodeChunk.language == language)
    if directory:
        stmt = stmt.where(CodeChunk.file_path.startswith(directory))

    chunks = db.execute(stmt).scalars().all()
    if not chunks:
        return "keyword", []

    ai = GeminiAIProvider()
    use_semantic = mode in {"auto", "semantic"} and ai.is_available

    if use_semantic:
        emb_rows = db.execute(
            select(ChunkEmbedding).where(ChunkEmbedding.analysis_id == analysis_id)
        ).scalars().all()
        if emb_rows:
            query_vec = ai.embed_query(query)
            if query_vec:
                emb_by_chunk = {e.chunk_id: e.vector_json for e in emb_rows}
                scored: List[tuple[float, CodeChunk]] = []
                for ch in chunks:
                    vec = emb_by_chunk.get(ch.id)
                    if vec:
                        scored.append((cosine_similarity(query_vec, vec), ch))
                if scored:
                    scored.sort(key=lambda x: x[0], reverse=True)
                    return "semantic", [
                        {
                            "file_path": ch.file_path,
                            "language": ch.language,
                            "start_line": ch.start_line,
                            "end_line": ch.end_line,
                            "snippet": ch.content[:600],
                            "content": ch.content[:3500],
                            "symbol_name": ch.symbol_name,
                            "match_type": "semantic",
                        }
                        for _, ch in scored[:limit]
                    ]

    # Keyword search fallback
    terms = [t.lower() for t in query.split() if len(t) >= 2] or [query.lower()]
    kw_scored: List[tuple[int, CodeChunk]] = []
    for ch in chunks:
        haystack = f"{ch.file_path}\n{ch.symbol_name or ''}\n{ch.content}".lower()
        score = sum(haystack.count(term) for term in terms)
        if query.lower() in haystack:
            score += 5
        if score > 0:
            kw_scored.append((score, ch))

    kw_scored.sort(key=lambda x: x[0], reverse=True)
    return "keyword", [
        {
            "file_path": ch.file_path,
            "language": ch.language,
            "start_line": ch.start_line,
            "end_line": ch.end_line,
            "snippet": ch.content[:600],
            "content": ch.content[:3500],
            "symbol_name": ch.symbol_name,
            "match_type": "keyword",
        }
        for _, ch in kw_scored[:limit]
    ]
