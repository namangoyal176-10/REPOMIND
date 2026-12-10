"""Pydantic v2 schemas for RepoMind REST API."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class AnalyzeRepositoryRequest(BaseModel):
    url: str = Field(..., min_length=10, max_length=500, description="Public GitHub repository URL")
    force_refresh: bool = Field(default=False, description="Force fresh analysis instead of cache")


class AnalyzeRepositoryResponse(BaseModel):
    analysis_id: str
    repository_full_name: str
    status: str
    cached: bool = False


class AnalysisStatusResponse(BaseModel):
    analysis_id: str
    status: str
    progress_stage: str
    progress_percent: int
    error_message: Optional[str] = None
    analyzed_files_count: int = 0
    total_tree_files: int = 0


class LanguageStat(BaseModel):
    name: str
    bytes: int
    percentage: float


class DirectoryStat(BaseModel):
    name: str
    file_count: int


class FileTypeStat(BaseModel):
    extension: str
    count: int


class OverviewResponse(BaseModel):
    analysis_id: str
    owner: str
    name: str
    full_name: str
    html_url: str
    description: Optional[str] = None
    stars_count: int
    forks_count: int
    open_issues_count: int
    primary_language: Optional[str] = None
    license_name: Optional[str] = None
    default_branch: str
    commit_sha: str
    is_archived: bool
    is_favorite: bool = False
    repo_created_at: Optional[str] = None
    repo_updated_at: Optional[str] = None
    analyzed_at: Optional[datetime] = None

    total_tree_files: int
    analyzed_files_count: int
    total_analyzed_bytes: int
    is_partial: bool
    coverage_note: Optional[str] = None

    languages: List[LanguageStat]
    file_types: List[FileTypeStat]
    directory_summary: List[DirectoryStat]
    detected_frameworks: List[str]
    detected_dependencies: List[str]
    readme_content: Optional[str] = None
    ai_summary: Optional[str] = None
    ai_enabled: bool
    embeddings_ready: bool


class TreeNode(BaseModel):
    name: str
    path: str
    type: str  # "dir" | "file"
    language: Optional[str] = None
    size_bytes: Optional[int] = None
    analyzed: bool = False
    children: Optional[List["TreeNode"]] = None


class TreeResponse(BaseModel):
    analysis_id: str
    commit_sha: str
    tree: List[TreeNode]


class SymbolInfo(BaseModel):
    name: str
    kind: str  # function, class, method, export
    line: int


class SourceFileDetail(BaseModel):
    path: str
    name: str
    directory: str
    language: Optional[str] = None
    size_bytes: int
    line_count: int
    content: str
    github_url: str
    symbols: List[SymbolInfo]
    imports: List[str]


class GraphNodeSchema(BaseModel):
    id: str
    label: str
    node_type: str  # file, external, unresolved
    language: Optional[str] = None
    directory: str
    is_entry_point: bool


class GraphEdgeSchema(BaseModel):
    id: str
    source: str
    target: str
    edge_type: str  # internal, external, unresolved
    import_name: str


class GraphResponse(BaseModel):
    analysis_id: str
    nodes: List[GraphNodeSchema]
    edges: List[GraphEdgeSchema]


class Citation(BaseModel):
    file_path: str
    start_line: int
    end_line: int
    commit_sha: str
    github_url: str
    snippet: Optional[str] = None


class ExplainFileRequest(BaseModel):
    file_path: str
    selected_code: Optional[str] = None
    start_line: Optional[int] = None
    end_line: Optional[int] = None


class ExplainFileResponse(BaseModel):
    file_path: str
    explanation: str
    ai_enabled: bool
    citations: List[Citation] = []


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None


class ChatResponse(BaseModel):
    conversation_id: str
    answer: str
    citations: List[Citation]
    ai_enabled: bool
    retrieval_mode: str  # "rag_vector", "keyword", "unavailable"


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    mode: str = Field(default="auto", pattern="^(auto|keyword|semantic)$")
    language: Optional[str] = None
    directory: Optional[str] = None
    limit: int = Field(default=20, ge=1, le=50)


class SearchResultItem(BaseModel):
    file_path: str
    language: Optional[str] = None
    start_line: int
    end_line: int
    snippet: str
    github_url: str
    match_type: str  # "keyword" or "semantic"
    symbol_name: Optional[str] = None


class SearchResponse(BaseModel):
    query: str
    mode_used: str
    ai_enabled: bool
    results: List[SearchResultItem]


class GitHubIssueItem(BaseModel):
    number: int
    title: str
    body: Optional[str] = None
    labels: List[str]
    state: str
    created_at: str
    updated_at: str
    assignee: Optional[str] = None
    comments_count: int
    html_url: str
    is_beginner_friendly: bool


class IssuesResponse(BaseModel):
    analysis_id: str
    repository_full_name: str
    issues: List[GitHubIssueItem]


class IssueGuidanceRequest(BaseModel):
    issue_number: int
    issue_title: str
    issue_body: Optional[str] = None
    labels: List[str] = []


class IssueGuidanceResponse(BaseModel):
    issue_number: int
    ai_enabled: bool
    guidance_markdown: str
    relevant_files: List[Citation] = []
    matched_symbols: List[str] = []
    related_graph_files: List[str] = []
    confidence_note: Optional[str] = None


class RoadmapStep(BaseModel):
    id: str
    title: str
    description: str
    category: str  # setup, architecture, code, testing, contribution
    source_type: str  # "verified_docs" | "ai_recommended"
    related_files: List[str] = []


class RoadmapResponse(BaseModel):
    analysis_id: str
    roadmap_id: str
    ai_enabled: bool
    overview: str
    required_languages: List[str]
    required_frameworks: List[str]
    setup_instructions: Optional[str] = None
    testing_instructions: Optional[str] = None
    contribution_guidelines: Optional[str] = None
    steps: List[RoadmapStep]
    completed_steps: List[str]


class RoadmapProgressRequest(BaseModel):
    completed_steps: List[str]


class SavedAnalysisItem(BaseModel):
    analysis_id: str
    repository_full_name: str
    html_url: str
    description: Optional[str] = None
    primary_language: Optional[str] = None
    stars_count: int
    status: str
    analyzed_files_count: int
    is_favorite: bool
    created_at: datetime


class HealthResponse(BaseModel):
    status: str
    version: str
    ai_enabled: bool
    database_type: str
    github_token_configured: bool


class CentralModuleStat(BaseModel):
    path: str
    language: Optional[str] = None
    in_degree: int
    out_degree: int
    line_count: int = 0


class FileHotspotStat(BaseModel):
    path: str
    language: Optional[str] = None
    line_count: int
    symbol_count: int


class ReadinessSignal(BaseModel):
    key: str
    label: str
    present: bool
    evidence_path: Optional[str] = None


class InsightsResponse(BaseModel):
    analysis_id: str
    total_lines: int
    total_symbols: int
    internal_edges: int
    external_edges: int
    central_modules: List[CentralModuleStat]
    largest_files: List[FileHotspotStat]
    circular_dependencies: List[List[str]]
    readiness_signals: List[ReadinessSignal]


class CompareRepoSummary(BaseModel):
    analysis_id: str
    full_name: str
    html_url: str
    description: Optional[str] = None
    primary_language: Optional[str] = None
    license_name: Optional[str] = None
    stars_count: int
    forks_count: int
    open_issues_count: int
    analyzed_files_count: int
    total_lines: int
    total_symbols: int
    internal_edges: int
    external_edges: int
    languages: List[LanguageStat]
    detected_frameworks: List[str]
    detected_dependencies: List[str]


class CompareResponse(BaseModel):
    left: CompareRepoSummary
    right: CompareRepoSummary
    shared_dependencies: List[str]
    shared_frameworks: List[str]


class HealthScoreCategory(BaseModel):
    category: str
    score: int
    max_score: int
    detail: str


class SecretFinding(BaseModel):
    file_path: str
    line: int
    kind: str
    masked_preview: str


class DependencyVuln(BaseModel):
    package: str
    ecosystem: str
    id: str
    summary: str
    advisory_url: Optional[str] = None


class HealthScanResponse(BaseModel):
    analysis_id: str
    overall_score: int
    score_breakdown: List[HealthScoreCategory]
    large_files: List[FileHotspotStat]
    circular_dependencies: List[List[str]]
    secret_findings: List[SecretFinding]
    osv_checked: bool
    vulnerabilities: List[DependencyVuln]


class PullRequestItem(BaseModel):
    number: int
    title: str
    body: Optional[str] = None
    state: str
    user_login: str
    created_at: str
    updated_at: str
    draft: bool = False
    html_url: str
    head_ref: str
    base_ref: str


class PullsResponse(BaseModel):
    analysis_id: str
    repository_full_name: str
    pulls: List[PullRequestItem]


class PullRequestFileDiff(BaseModel):
    filename: str
    status: str
    additions: int
    deletions: int
    patch: Optional[str] = None


class PullReviewResponse(BaseModel):
    pull_number: int
    title: str
    html_url: str
    ai_enabled: bool
    review_markdown: str
    changed_files: List[PullRequestFileDiff]


class ContributorItem(BaseModel):
    login: str
    avatar_url: Optional[str] = None
    html_url: Optional[str] = None
    contributions: int
