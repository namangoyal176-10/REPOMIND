"""RepoMind REST API v1 endpoints."""

import os
from collections import Counter, defaultdict
from typing import Dict, List, Set

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import InMemoryRateLimiter, sanitize_repo_path
from app.models.db_models import (
    ChatMessage,
    Conversation,
    DependencyEdge,
    DependencyNode,
    Repository,
    RepositoryAnalysis,
    SavedRoadmap,
    SourceFile,
)
from app.rag.gemini_provider import GeminiAIProvider, validate_citations
from app.schemas.api_schemas import (
    AnalysisStatusResponse,
    AnalyzeRepositoryRequest,
    AnalyzeRepositoryResponse,
    CentralModuleStat,
    ChatRequest,
    ChatResponse,
    CompareRepoSummary,
    CompareResponse,
    DirectoryStat,
    ExplainFileRequest,
    ExplainFileResponse,
    FileHotspotStat,
    FileTypeStat,
    GitHubIssueItem,
    GraphEdgeSchema,
    GraphNodeSchema,
    GraphResponse,
    InsightsResponse,
    IssueGuidanceRequest,
    IssueGuidanceResponse,
    IssuesResponse,
    LanguageStat,
    OverviewResponse,
    ReadinessSignal,
    RoadmapProgressRequest,
    RoadmapResponse,
    RoadmapStep,
    SavedAnalysisItem,
    SearchRequest,
    SearchResponse,
    SearchResultItem,
    SourceFileDetail,
    SymbolInfo,
    TreeNode,
    TreeResponse,
)
from app.services.analysis_service import (
    run_analysis_pipeline,
    search_code_chunks,
    start_or_get_analysis,
)
from app.services.github_client import GitHubAPIError, GitHubClient

router = APIRouter(prefix="/api/v1", tags=["repomind"])
settings = get_settings()
rate_limiter = InMemoryRateLimiter(settings.rate_limit_per_minute)


def _get_analysis_or_404(db: Session, analysis_id: str) -> RepositoryAnalysis:
    an = db.get(RepositoryAnalysis, analysis_id)
    if not an:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    return an


def _flatten_tree_paths(nodes: List[dict]) -> List[str]:
    paths: List[str] = []
    stack = list(nodes or [])
    while stack:
        node = stack.pop()
        p = node.get("path")
        if p:
            paths.append(p)
        for child in node.get("children") or []:
            stack.append(child)
    return paths


def _detect_internal_cycles(adj: Dict[str, List[str]], max_cycles: int = 8) -> List[List[str]]:
    """Find directed cycles in internal module dependency graph."""
    cycles: List[List[str]] = []
    seen_signatures: Set[tuple] = set()
    state: Dict[str, int] = {}  # 0=unvisited, 1=visiting, 2=done
    path: List[str] = []

    def dfs(u: str) -> None:
        if len(cycles) >= max_cycles:
            return
        state[u] = 1
        path.append(u)
        for v in adj.get(u, []):
            if len(cycles) >= max_cycles:
                break
            st = state.get(v, 0)
            if st == 1 and v in path:
                idx = path.index(v)
                cyc = path[idx:] + [v]
                sig = tuple(sorted(cyc[:-1]))
                if sig not in seen_signatures:
                    seen_signatures.add(sig)
                    cycles.append(cyc)
            elif st == 0:
                dfs(v)
        path.pop()
        state[u] = 2

    for node in sorted(adj.keys()):
        if len(cycles) >= max_cycles:
            break
        if state.get(node, 0) == 0:
            dfs(node)
    return cycles


def _build_compare_summary(db: Session, an: RepositoryAnalysis, repo: Repository) -> CompareRepoSummary:
    files = db.execute(
        select(SourceFile.line_count, SourceFile.symbols_json).where(SourceFile.analysis_id == an.id)
    ).all()
    total_lines = sum(lc or 0 for lc, _ in files)
    total_symbols = sum(len(syms or []) for _, syms in files)
    edges = db.execute(
        select(DependencyEdge.edge_type).where(DependencyEdge.analysis_id == an.id)
    ).scalars().all()
    internal_edges = sum(1 for et in edges if et == "internal")
    external_edges = sum(1 for et in edges if et == "external")

    lang_map = an.languages_json or {}
    total_bytes = sum(lang_map.values()) or 1
    languages = [
        LanguageStat(name=k, bytes=v, percentage=round((v / total_bytes) * 100, 1))
        for k, v in sorted(lang_map.items(), key=lambda x: x[1], reverse=True)
    ]

    return CompareRepoSummary(
        analysis_id=an.id,
        full_name=repo.full_name,
        html_url=repo.html_url,
        description=repo.description,
        primary_language=repo.primary_language,
        license_name=repo.license_name,
        stars_count=repo.stars_count,
        forks_count=repo.forks_count,
        open_issues_count=repo.open_issues_count,
        analyzed_files_count=an.analyzed_files_count,
        total_lines=total_lines,
        total_symbols=total_symbols,
        internal_edges=internal_edges,
        external_edges=external_edges,
        languages=languages,
        detected_frameworks=an.detected_frameworks_json or [],
        detected_dependencies=an.detected_dependencies_json or [],
    )


@router.post("/repositories/analyze", response_model=AnalyzeRepositoryResponse)
async def analyze_repository(
    payload: AnalyzeRepositoryRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    db: Session = Depends(get_db),
):
    """Validate GitHub URL and start (or return cached) repository analysis."""
    rate_limiter.check(request)
    try:
        analysis, full_name, cached = await start_or_get_analysis(
            db, payload.url, force_refresh=payload.force_refresh
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    if not cached:
        owner, repo_name = full_name.split("/", 1)
        if os.environ.get("VERCEL"):
            # Vercel serverless freezes BackgroundTasks after response; run inline
            await run_analysis_pipeline(analysis.id, owner, repo_name, analysis.commit_sha)
            db.refresh(analysis)
        else:
            background_tasks.add_task(
                run_analysis_pipeline, analysis.id, owner, repo_name, analysis.commit_sha
            )

    return AnalyzeRepositoryResponse(
        analysis_id=analysis.id,
        repository_full_name=full_name,
        status=analysis.status,
        cached=cached,
    )


@router.get("/analyses", response_model=List[SavedAnalysisItem])
def list_analyses(db: Session = Depends(get_db)):
    """List saved/recent repository analyses."""
    rows = db.execute(
        select(RepositoryAnalysis, Repository)
        .join(Repository, RepositoryAnalysis.repository_id == Repository.id)
        .order_by(desc(RepositoryAnalysis.created_at))
        .limit(30)
    ).all()

    return [
        SavedAnalysisItem(
            analysis_id=an.id,
            repository_full_name=repo.full_name,
            html_url=repo.html_url,
            description=repo.description,
            primary_language=repo.primary_language,
            stars_count=repo.stars_count,
            status=an.status,
            analyzed_files_count=an.analyzed_files_count,
            is_favorite=repo.is_favorite,
            created_at=an.created_at,
        )
        for an, repo in rows
    ]


@router.post("/analyses/{analysis_id}/favorite")
def toggle_favorite(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    repo.is_favorite = not repo.is_favorite
    db.commit()
    return {"is_favorite": repo.is_favorite}


@router.delete("/analyses/{analysis_id}")
def delete_analysis(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    db.delete(an)
    db.commit()
    return {"deleted": True}


@router.get("/analyses/compare", response_model=CompareResponse)
def compare_analyses(
    left_id: str = Query(..., description="First analysis ID"),
    right_id: str = Query(..., description="Second analysis ID"),
    db: Session = Depends(get_db),
):
    """Compare two analyzed repositories side-by-side using verified metrics."""
    left_an = _get_analysis_or_404(db, left_id)
    right_an = _get_analysis_or_404(db, right_id)
    left_repo = db.get(Repository, left_an.repository_id)
    right_repo = db.get(Repository, right_an.repository_id)
    if not left_repo or not right_repo:
        raise HTTPException(status_code=404, detail="Repository metadata not found.")

    left_summary = _build_compare_summary(db, left_an, left_repo)
    right_summary = _build_compare_summary(db, right_an, right_repo)

    left_deps = {d.lower(): d for d in left_summary.detected_dependencies}
    right_deps = {d.lower(): d for d in right_summary.detected_dependencies}
    shared_deps = sorted(left_deps[k] for k in set(left_deps) & set(right_deps))

    left_fw = {f.lower(): f for f in left_summary.detected_frameworks}
    right_fw = {f.lower(): f for f in right_summary.detected_frameworks}
    shared_fw = sorted(left_fw[k] for k in set(left_fw) & set(right_fw))

    return CompareResponse(
        left=left_summary,
        right=right_summary,
        shared_dependencies=shared_deps,
        shared_frameworks=shared_fw,
    )


@router.get("/analyses/{analysis_id}/insights", response_model=InsightsResponse)
def get_analysis_insights(analysis_id: str, db: Session = Depends(get_db)):
    """Compute architectural hubs, file hotspots, import cycles, and contributor readiness signals."""
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")

    source_rows = db.execute(
        select(
            SourceFile.path,
            SourceFile.language,
            SourceFile.line_count,
            SourceFile.symbols_json,
        ).where(SourceFile.analysis_id == analysis_id)
    ).all()

    file_meta = {p: (lang, lc or 0, len(syms or [])) for p, lang, lc, syms in source_rows}
    total_lines = sum(m[1] for m in file_meta.values())
    total_symbols = sum(m[2] for m in file_meta.values())

    edges = db.execute(
        select(DependencyEdge.source_key, DependencyEdge.target_key, DependencyEdge.edge_type)
        .where(DependencyEdge.analysis_id == analysis_id)
    ).all()

    in_deg: Counter = Counter()
    out_deg: Counter = Counter()
    adj: Dict[str, List[str]] = defaultdict(list)
    internal_edges = 0
    external_edges = 0

    for src, tgt, etype in edges:
        if etype == "internal":
            internal_edges += 1
            out_deg[src] += 1
            in_deg[tgt] += 1
            adj[src].append(tgt)
        elif etype == "external":
            external_edges += 1
            out_deg[src] += 1

    central_candidates = set(in_deg.keys()) | {p for p in out_deg.keys() if p in file_meta}
    central_modules = [
        CentralModuleStat(
            path=p,
            language=file_meta.get(p, (None, 0, 0))[0],
            in_degree=in_deg[p],
            out_degree=out_deg[p],
            line_count=file_meta.get(p, (None, 0, 0))[1],
        )
        for p in central_candidates
        if p in file_meta
    ]
    central_modules.sort(key=lambda m: (m.in_degree, m.out_degree, m.line_count), reverse=True)

    largest_files = [
        FileHotspotStat(
            path=p,
            language=lang,
            line_count=lc or 0,
            symbol_count=len(syms or []),
        )
        for p, lang, lc, syms in source_rows
    ]
    largest_files.sort(key=lambda f: (f.line_count, f.symbol_count), reverse=True)

    cycles = _detect_internal_cycles(adj)

    all_paths = _flatten_tree_paths(an.file_tree_json or [])
    lower_paths = [(p, p.lower()) for p in all_paths]

    def find_match(predicate) -> str | None:
        for orig, low in lower_paths:
            if predicate(low):
                return orig
        return None

    readme_match = find_match(lambda p: p.endswith("readme.md") or p == "readme" or p.endswith("readme.rst"))
    license_match = find_match(lambda p: "license" in p.split("/")[-1])
    contrib_match = find_match(lambda p: "contributing" in p.split("/")[-1])
    ci_match = find_match(lambda p: p.startswith(".github/workflows/") and (p.endswith(".yml") or p.endswith(".yaml")))
    tests_match = find_match(lambda p: p.startswith("tests/") or p.startswith("test/") or "/test_" in p or ".test." in p or ".spec." in p)
    manifest_match = find_match(
        lambda p: p in ("pyproject.toml", "setup.py", "requirements.txt", "package.json", "cargo.toml", "go.mod")
    )

    readiness_signals = [
        ReadinessSignal(key="readme", label="README Documentation", present=bool(readme_match or an.readme_content), evidence_path=readme_match),
        ReadinessSignal(key="license", label="Open-Source License", present=bool(license_match or repo.license_name), evidence_path=license_match or repo.license_name),
        ReadinessSignal(key="contributing", label="Contributing Guide", present=bool(contrib_match), evidence_path=contrib_match),
        ReadinessSignal(key="ci", label="CI/CD Workflows", present=bool(ci_match), evidence_path=ci_match),
        ReadinessSignal(key="tests", label="Automated Test Suite", present=bool(tests_match), evidence_path=tests_match),
        ReadinessSignal(key="manifest", label="Dependency Manifest", present=bool(manifest_match), evidence_path=manifest_match),
    ]

    return InsightsResponse(
        analysis_id=an.id,
        total_lines=total_lines,
        total_symbols=total_symbols,
        internal_edges=internal_edges,
        external_edges=external_edges,
        central_modules=central_modules[:8],
        largest_files=largest_files[:8],
        circular_dependencies=cycles,
        readiness_signals=readiness_signals,
    )


@router.get("/analyses/{analysis_id}/status", response_model=AnalysisStatusResponse)
def get_analysis_status(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    return AnalysisStatusResponse(
        analysis_id=an.id,
        status=an.status,
        progress_stage=an.progress_stage,
        progress_percent=an.progress_percent,
        error_message=an.error_message,
        analyzed_files_count=an.analyzed_files_count,
        total_tree_files=an.total_tree_files,
    )


@router.get("/analyses/{analysis_id}/overview", response_model=OverviewResponse)
def get_analysis_overview(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")

    lang_map = an.languages_json or {}
    total_lang_bytes = sum(lang_map.values()) or 1
    languages = [
        LanguageStat(
            name=name,
            bytes=b,
            percentage=round((b / total_lang_bytes) * 100, 1),
        )
        for name, b in sorted(lang_map.items(), key=lambda x: x[1], reverse=True)
    ]

    # File type distribution from analyzed SourceFiles
    files = db.execute(
        select(SourceFile.name).where(SourceFile.analysis_id == analysis_id)
    ).scalars().all()
    ext_counter: Counter = Counter()
    for fname in files:
        if "." in fname:
            ext_counter["." + fname.rsplit(".", 1)[-1].lower()] += 1
        else:
            ext_counter[fname] += 1
    file_types = [FileTypeStat(extension=k, count=v) for k, v in ext_counter.most_common(10)]

    ai = GeminiAIProvider()
    return OverviewResponse(
        analysis_id=an.id,
        owner=repo.owner,
        name=repo.name,
        full_name=repo.full_name,
        html_url=repo.html_url,
        description=repo.description,
        stars_count=repo.stars_count,
        forks_count=repo.forks_count,
        open_issues_count=repo.open_issues_count,
        primary_language=repo.primary_language,
        license_name=repo.license_name,
        default_branch=repo.default_branch,
        commit_sha=an.commit_sha,
        is_archived=repo.is_archived,
        is_favorite=repo.is_favorite,
        repo_created_at=repo.repo_created_at,
        repo_updated_at=repo.repo_updated_at,
        analyzed_at=an.completed_at or an.created_at,
        total_tree_files=an.total_tree_files,
        analyzed_files_count=an.analyzed_files_count,
        total_analyzed_bytes=an.total_analyzed_bytes,
        is_partial=an.is_partial,
        coverage_note=an.coverage_note,
        languages=languages,
        file_types=file_types,
        directory_summary=[DirectoryStat(**d) for d in (an.directory_summary_json or [])],
        detected_frameworks=an.detected_frameworks_json or [],
        detected_dependencies=an.detected_dependencies_json or [],
        readme_content=an.readme_content,
        ai_summary=an.ai_summary,
        ai_enabled=ai.is_available,
        embeddings_ready=an.embeddings_ready,
    )


@router.get("/analyses/{analysis_id}/tree", response_model=TreeResponse)
def get_analysis_tree(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    return TreeResponse(
        analysis_id=an.id,
        commit_sha=an.commit_sha,
        tree=[TreeNode(**n) for n in (an.file_tree_json or [])],
    )


@router.get("/analyses/{analysis_id}/files", response_model=SourceFileDetail)
def get_source_file(
    analysis_id: str,
    path: str = Query(..., description="Repository-relative file path"),
    db: Session = Depends(get_db),
):
    safe_path = sanitize_repo_path(path)
    if not safe_path:
        raise HTTPException(status_code=400, detail="Invalid file path.")

    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    sf = db.execute(
        select(SourceFile).where(
            SourceFile.analysis_id == analysis_id,
            SourceFile.path == safe_path,
        )
    ).scalar_one_or_none()

    if not sf:
        raise HTTPException(
            status_code=404,
            detail="File was not included in the analyzed snapshot (excluded, binary, or beyond resource limits).",
        )

    return SourceFileDetail(
        path=sf.path,
        name=sf.name,
        directory=sf.directory,
        language=sf.language,
        size_bytes=sf.size_bytes,
        line_count=sf.line_count,
        content=sf.content,
        github_url=f"{repo.html_url}/blob/{an.commit_sha}/{sf.path}" if repo else "",
        symbols=[SymbolInfo(**s) for s in (sf.symbols_json or [])],
        imports=sf.imports_json or [],
    )


@router.get("/analyses/{analysis_id}/graph", response_model=GraphResponse)
def get_dependency_graph(analysis_id: str, db: Session = Depends(get_db)):
    _get_analysis_or_404(db, analysis_id)
    nodes = db.execute(
        select(DependencyNode).where(DependencyNode.analysis_id == analysis_id)
    ).scalars().all()
    edges = db.execute(
        select(DependencyEdge).where(DependencyEdge.analysis_id == analysis_id)
    ).scalars().all()

    return GraphResponse(
        analysis_id=analysis_id,
        nodes=[
            GraphNodeSchema(
                id=n.node_key,
                label=n.label,
                node_type=n.node_type,
                language=n.language,
                directory=n.directory,
                is_entry_point=n.is_entry_point,
            )
            for n in nodes
        ],
        edges=[
            GraphEdgeSchema(
                id=e.id,
                source=e.source_key,
                target=e.target_key,
                edge_type=e.edge_type,
                import_name=e.import_name,
            )
            for e in edges
        ],
    )


@router.post("/analyses/{analysis_id}/explain", response_model=ExplainFileResponse)
def explain_file_or_snippet(
    analysis_id: str,
    payload: ExplainFileRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    rate_limiter.check(request)
    safe_path = sanitize_repo_path(payload.file_path)
    if not safe_path:
        raise HTTPException(status_code=400, detail="Invalid file path.")

    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    sf = db.execute(
        select(SourceFile).where(
            SourceFile.analysis_id == analysis_id, SourceFile.path == safe_path
        )
    ).scalar_one_or_none()
    if not sf:
        raise HTTPException(status_code=404, detail="Source file not found in analyzed snapshot.")

    ai = GeminiAIProvider()
    if not ai.is_available:
        return ExplainFileResponse(
            file_path=sf.path,
            explanation=(
                "Gemini AI is not configured. Set `GEMINI_API_KEY` in `backend/.env` "
                "(get a key from https://aistudio.google.com/apikey) and restart the backend to enable AI code explanations."
            ),
            ai_enabled=False,
            citations=[],
        )

    explanation = ai.explain_code(
        repo_full_name=repo.full_name if repo else "",
        file_path=sf.path,
        content=sf.content,
        selected_code=payload.selected_code,
    )
    return ExplainFileResponse(
        file_path=sf.path,
        explanation=explanation or "Unable to generate explanation.",
        ai_enabled=True,
        citations=[],
    )


@router.post("/analyses/{analysis_id}/chat", response_model=ChatResponse)
def chat_with_repository(
    analysis_id: str,
    payload: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    rate_limiter.check(request)
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")

    ai = GeminiAIProvider()

    # Load or create conversation
    conv = None
    if payload.conversation_id:
        conv = db.get(Conversation, payload.conversation_id)
        if conv and conv.analysis_id != analysis_id:
            conv = None
    if conv is None:
        conv = Conversation(analysis_id=analysis_id, title=payload.message[:80])
        db.add(conv)
        db.flush()

    if not ai.is_available:
        db.commit()
        return ChatResponse(
            conversation_id=conv.id,
            answer=(
                "AI Repository Assistant requires `GEMINI_API_KEY` in `backend/.env`. "
                "You can still explore the file tree, architecture graph, keyword code search, and GitHub issues."
            ),
            citations=[],
            ai_enabled=False,
            retrieval_mode="unavailable",
        )

    mode_used, retrieved = search_code_chunks(
        db=db, analysis_id=analysis_id, query=payload.message, mode="auto", limit=8
    )

    history = [
        {"role": m.role, "content": m.content}
        for m in conv.messages
    ]

    answer = ai.answer_with_rag(
        repo_full_name=repo.full_name,
        commit_sha=an.commit_sha,
        question=payload.message,
        context_chunks=retrieved,
        history=history,
    ) or "Unable to generate response."

    # Validate citations against actual analyzed files & line counts
    file_lines = {
        path: lc
        for path, lc in db.execute(
            select(SourceFile.path, SourceFile.line_count).where(SourceFile.analysis_id == analysis_id)
        ).all()
    }
    citations = validate_citations(
        answer_text=answer,
        files_line_counts=file_lines,
        repo_html_url=repo.html_url,
        commit_sha=an.commit_sha,
        fallback_chunks=retrieved,
    )

    db.add(ChatMessage(conversation_id=conv.id, role="user", content=payload.message))
    db.add(
        ChatMessage(
            conversation_id=conv.id,
            role="assistant",
            content=answer,
            citations_json=[c.model_dump() for c in citations],
        )
    )
    db.commit()

    return ChatResponse(
        conversation_id=conv.id,
        answer=answer,
        citations=citations,
        ai_enabled=True,
        retrieval_mode="rag_vector" if mode_used == "semantic" else "keyword",
    )


@router.post("/analyses/{analysis_id}/search", response_model=SearchResponse)
def search_repository_code(
    analysis_id: str,
    payload: SearchRequest,
    db: Session = Depends(get_db),
):
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    ai = GeminiAIProvider()

    mode_used, raw_results = search_code_chunks(
        db=db,
        analysis_id=analysis_id,
        query=payload.query,
        mode=payload.mode,
        language=payload.language,
        directory=payload.directory,
        limit=payload.limit,
    )

    items = [
        SearchResultItem(
            file_path=r["file_path"],
            language=r["language"],
            start_line=r["start_line"],
            end_line=r["end_line"],
            snippet=r["snippet"],
            github_url=(
                f"{repo.html_url}/blob/{an.commit_sha}/{r['file_path']}#L{r['start_line']}-L{r['end_line']}"
                if repo
                else ""
            ),
            match_type=r["match_type"],
            symbol_name=r.get("symbol_name"),
        )
        for r in raw_results
    ]

    return SearchResponse(
        query=payload.query,
        mode_used=mode_used,
        ai_enabled=ai.is_available,
        results=items,
    )


@router.get("/github/rate-limit")
async def get_github_rate_limit():
    """Return current GitHub REST API rate-limit status (never exposes token)."""
    gh = GitHubClient()
    try:
        return await gh.get_rate_limit()
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get("/analyses/{analysis_id}/issues", response_model=IssuesResponse)
async def get_repository_issues(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")

    gh = GitHubClient()
    try:
        raw_issues = await gh.get_open_issues(repo.owner, repo.name)
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    beginner_keywords = {"good first issue", "beginner", "easy", "starter", "help wanted", "first-timers-only"}
    issues: List[GitHubIssueItem] = []
    for item in raw_issues:
        labels = [lbl["name"] for lbl in item.get("labels", []) if isinstance(lbl, dict) and "name" in lbl]
        is_beginner = any(k in lbl.lower() for lbl in labels for k in beginner_keywords)
        assignee_obj = item.get("assignee")
        issues.append(
            GitHubIssueItem(
                number=item["number"],
                title=item["title"],
                body=(item.get("body") or "")[:3000],
                labels=labels,
                state=item.get("state", "open"),
                created_at=item.get("created_at", ""),
                updated_at=item.get("updated_at", ""),
                assignee=assignee_obj.get("login") if isinstance(assignee_obj, dict) else None,
                comments_count=item.get("comments", 0),
                html_url=item.get("html_url", ""),
                is_beginner_friendly=is_beginner,
            )
        )

    # Sort beginner-friendly issues first
    issues.sort(key=lambda i: (0 if i.is_beginner_friendly else 1, i.comments_count))
    return IssuesResponse(
        analysis_id=analysis_id,
        repository_full_name=repo.full_name,
        issues=issues,
    )


@router.post("/analyses/{analysis_id}/issues/guidance", response_model=IssueGuidanceResponse)
def generate_issue_guidance(
    analysis_id: str,
    payload: IssueGuidanceRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    rate_limiter.check(request)
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")

    ai = GeminiAIProvider()
    if not ai.is_available:
        return IssueGuidanceResponse(
            issue_number=payload.issue_number,
            ai_enabled=False,
            guidance_markdown=(
                "AI Contribution Guidance requires `GEMINI_API_KEY` in `backend/.env`. "
                "You can still inspect the verified GitHub issue details and search the codebase."
            ),
            relevant_files=[],
        )

    _, retrieved = search_code_chunks(
        db=db,
        analysis_id=analysis_id,
        query=f"{payload.issue_title} {(payload.issue_body or '')[:300]}",
        mode="auto",
        limit=5,
    )

    guidance = ai.generate_issue_guidance(
        repo_full_name=repo.full_name,
        issue_number=payload.issue_number,
        issue_title=payload.issue_title,
        issue_body=payload.issue_body,
        labels=payload.labels,
        context_chunks=retrieved,
    ) or "Unable to generate guidance."

    file_lines = {
        path: lc
        for path, lc in db.execute(
            select(SourceFile.path, SourceFile.line_count).where(SourceFile.analysis_id == analysis_id)
        ).all()
    }
    citations = validate_citations(
        answer_text=guidance,
        files_line_counts=file_lines,
        repo_html_url=repo.html_url,
        commit_sha=an.commit_sha,
        fallback_chunks=retrieved,
    )

    return IssueGuidanceResponse(
        issue_number=payload.issue_number,
        ai_enabled=True,
        guidance_markdown=guidance,
        relevant_files=citations,
    )


@router.post("/analyses/{analysis_id}/roadmap", response_model=RoadmapResponse)
def get_or_generate_roadmap(analysis_id: str, db: Session = Depends(get_db)):
    an = _get_analysis_or_404(db, analysis_id)
    repo = db.get(Repository, an.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")

    existing = db.execute(
        select(SavedRoadmap).where(SavedRoadmap.analysis_id == analysis_id)
    ).scalar_one_or_none()

    ai = GeminiAIProvider()
    languages = list((an.languages_json or {}).keys())
    frameworks = an.detected_frameworks_json or []

    if existing:
        data = existing.roadmap_json
        return RoadmapResponse(
            analysis_id=analysis_id,
            roadmap_id=existing.id,
            ai_enabled=ai.is_available,
            overview=data.get("overview", ""),
            required_languages=languages,
            required_frameworks=frameworks,
            setup_instructions=data.get("setup_instructions"),
            testing_instructions=data.get("testing_instructions"),
            contribution_guidelines=data.get("contribution_guidelines"),
            steps=[RoadmapStep(**s) for s in data.get("steps", [])],
            completed_steps=existing.completed_steps_json or [],
        )

    file_paths = db.execute(
        select(SourceFile.path).where(SourceFile.analysis_id == analysis_id)
    ).scalars().all()

    generated = None
    if ai.is_available:
        generated = ai.generate_roadmap_json(
            repo_full_name=repo.full_name,
            languages=languages,
            frameworks=frameworks,
            readme=an.readme_content,
            file_paths=list(file_paths),
        )

    if not generated or not isinstance(generated.get("steps"), list):
        # Deterministic verified fallback roadmap from actual repo structure
        key_files = [
            p for p in file_paths
            if any(k in p.lower() for k in ("readme", "package.json", "pyproject.toml", "main.", "app.", "index."))
        ][:6]
        generated = {
            "overview": repo.description or f"Onboarding roadmap for {repo.full_name}.",
            "setup_instructions": "Inspect README.md and package/dependency manifests for local setup commands.",
            "testing_instructions": "Check test directories or CI workflows under .github/workflows/ for test commands.",
            "contribution_guidelines": "Review CONTRIBUTING.md (if present) and open beginner-friendly issues before opening a PR.",
            "steps": [
                {
                    "id": "step-1",
                    "title": "Read Repository Documentation",
                    "description": "Review README.md and license terms to understand project goals and conventions.",
                    "category": "setup",
                    "source_type": "verified_docs",
                    "related_files": [p for p in file_paths if "readme" in p.lower()][:2],
                },
                {
                    "id": "step-2",
                    "title": "Inspect Dependencies & Environment",
                    "description": "Examine dependency manifests to see required runtimes, libraries, and tooling.",
                    "category": "setup",
                    "source_type": "verified_docs",
                    "related_files": [
                        p for p in file_paths
                        if p.rsplit("/", 1)[-1] in {"package.json", "requirements.txt", "pyproject.toml", "go.mod"}
                    ][:3],
                },
                {
                    "id": "step-3",
                    "title": "Explore Entry Points & Architecture",
                    "description": "Use the Architecture Graph and File Explorer to trace core modules.",
                    "category": "architecture",
                    "source_type": "ai_recommended",
                    "related_files": key_files[:4],
                },
                {
                    "id": "step-4",
                    "title": "Locate & Run Existing Tests",
                    "description": "Study existing unit/integration tests to learn expected behavior and test patterns.",
                    "category": "testing",
                    "source_type": "verified_docs",
                    "related_files": [p for p in file_paths if "test" in p.lower()][:4],
                },
                {
                    "id": "step-5",
                    "title": "Pick a Beginner-Friendly Issue",
                    "description": "Filter open issues for good-first-issue or documentation tasks and read all comments.",
                    "category": "contribution",
                    "source_type": "ai_recommended",
                    "related_files": [],
                },
            ],
        }

    saved = SavedRoadmap(
        analysis_id=analysis_id,
        roadmap_json=generated,
        completed_steps_json=[],
    )
    db.add(saved)
    db.commit()
    db.refresh(saved)

    return RoadmapResponse(
        analysis_id=analysis_id,
        roadmap_id=saved.id,
        ai_enabled=ai.is_available,
        overview=generated.get("overview", ""),
        required_languages=languages,
        required_frameworks=frameworks,
        setup_instructions=generated.get("setup_instructions"),
        testing_instructions=generated.get("testing_instructions"),
        contribution_guidelines=generated.get("contribution_guidelines"),
        steps=[RoadmapStep(**s) for s in generated.get("steps", [])],
        completed_steps=[],
    )


@router.put("/analyses/{analysis_id}/roadmap/progress")
def update_roadmap_progress(
    analysis_id: str,
    payload: RoadmapProgressRequest,
    db: Session = Depends(get_db),
):
    saved = db.execute(
        select(SavedRoadmap).where(SavedRoadmap.analysis_id == analysis_id)
    ).scalar_one_or_none()
    if not saved:
        raise HTTPException(status_code=404, detail="Roadmap not found.")
    saved.completed_steps_json = payload.completed_steps
    db.commit()
    return {"completed_steps": saved.completed_steps_json}
