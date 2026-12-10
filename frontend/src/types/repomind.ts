export interface AnalyzeResponse {
  analysis_id: string;
  repository_full_name: string;
  status: string;
  cached: boolean;
}

export interface AnalysisStatus {
  analysis_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress_stage: string;
  progress_percent: number;
  error_message?: string | null;
  analyzed_files_count: number;
  total_tree_files: number;
}

export interface LanguageStat {
  name: string;
  bytes: number;
  percentage: number;
}

export interface DirectoryStat {
  name: string;
  file_count: number;
}

export interface FileTypeStat {
  extension: string;
  count: number;
}

export interface OverviewData {
  analysis_id: string;
  owner: string;
  name: string;
  full_name: string;
  html_url: string;
  description?: string | null;
  stars_count: number;
  forks_count: number;
  open_issues_count: number;
  primary_language?: string | null;
  license_name?: string | null;
  default_branch: string;
  commit_sha: string;
  is_archived: boolean;
  is_favorite: boolean;
  repo_created_at?: string | null;
  repo_updated_at?: string | null;
  analyzed_at?: string | null;
  total_tree_files: number;
  analyzed_files_count: number;
  total_analyzed_bytes: number;
  is_partial: boolean;
  coverage_note?: string | null;
  languages: LanguageStat[];
  file_types: FileTypeStat[];
  directory_summary: DirectoryStat[];
  detected_frameworks: string[];
  detected_dependencies: string[];
  readme_content?: string | null;
  ai_summary?: string | null;
  ai_enabled: boolean;
  embeddings_ready: boolean;
}

export interface TreeNode {
  name: string;
  path: string;
  type: "dir" | "file";
  language?: string | null;
  size_bytes?: number | null;
  analyzed: boolean;
  children?: TreeNode[] | null;
}

export interface SymbolInfo {
  name: string;
  kind: string;
  line: number;
}

export interface SourceFileDetail {
  path: string;
  name: string;
  directory: string;
  language?: string | null;
  size_bytes: number;
  line_count: number;
  content: string;
  github_url: string;
  symbols: SymbolInfo[];
  imports: string[];
}

export interface GraphNodeData {
  id: string;
  label: string;
  node_type: "file" | "external" | "unresolved";
  language?: string | null;
  directory: string;
  is_entry_point: boolean;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  edge_type: "internal" | "external" | "unresolved";
  import_name: string;
}

export interface GraphResponse {
  analysis_id: string;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export interface Citation {
  file_path: string;
  start_line: number;
  end_line: number;
  commit_sha: string;
  github_url: string;
  snippet?: string | null;
}

export interface ChatResponse {
  conversation_id: string;
  answer: string;
  citations: Citation[];
  ai_enabled: boolean;
  retrieval_mode: string;
}

export interface SearchResultItem {
  file_path: string;
  language?: string | null;
  start_line: number;
  end_line: number;
  snippet: string;
  github_url: string;
  match_type: "keyword" | "semantic";
  symbol_name?: string | null;
}

export interface SearchResponse {
  query: string;
  mode_used: string;
  ai_enabled: boolean;
  results: SearchResultItem[];
}

export interface GitHubIssueItem {
  number: number;
  title: string;
  body?: string | null;
  labels: string[];
  state: string;
  created_at: string;
  updated_at: string;
  assignee?: string | null;
  comments_count: number;
  html_url: string;
  is_beginner_friendly: boolean;
}

export interface RoadmapStep {
  id: string;
  title: string;
  description: string;
  category: string;
  source_type: "verified_docs" | "ai_recommended";
  related_files: string[];
}

export interface RoadmapResponse {
  analysis_id: string;
  roadmap_id: string;
  ai_enabled: boolean;
  overview: string;
  required_languages: string[];
  required_frameworks: string[];
  setup_instructions?: string | null;
  testing_instructions?: string | null;
  contribution_guidelines?: string | null;
  steps: RoadmapStep[];
  completed_steps: string[];
}

export interface SavedAnalysisItem {
  analysis_id: string;
  repository_full_name: string;
  html_url: string;
  description?: string | null;
  primary_language?: string | null;
  stars_count: number;
  status: string;
  analyzed_files_count: number;
  is_favorite: boolean;
  created_at: string;
}

export interface HealthStatus {
  status: string;
  version: string;
  ai_enabled: boolean;
  database_type: string;
  github_token_configured: boolean;
}

export interface CentralModuleStat {
  path: string;
  language?: string | null;
  in_degree: number;
  out_degree: number;
  line_count: number;
}

export interface FileHotspotStat {
  path: string;
  language?: string | null;
  line_count: number;
  symbol_count: number;
}

export interface ReadinessSignal {
  key: string;
  label: string;
  present: boolean;
  evidence_path?: string | null;
}

export interface InsightsData {
  analysis_id: string;
  total_lines: number;
  total_symbols: number;
  internal_edges: number;
  external_edges: number;
  central_modules: CentralModuleStat[];
  largest_files: FileHotspotStat[];
  circular_dependencies: string[][];
  readiness_signals: ReadinessSignal[];
}

export interface CompareRepoSummary {
  analysis_id: string;
  full_name: string;
  html_url: string;
  description?: string | null;
  primary_language?: string | null;
  license_name?: string | null;
  stars_count: number;
  forks_count: number;
  open_issues_count: number;
  analyzed_files_count: number;
  total_lines: number;
  total_symbols: number;
  internal_edges: number;
  external_edges: number;
  languages: LanguageStat[];
  detected_frameworks: string[];
  detected_dependencies: string[];
}

export interface CompareData {
  left: CompareRepoSummary;
  right: CompareRepoSummary;
  shared_dependencies: string[];
  shared_frameworks: string[];
}

export interface HealthScoreCategory {
  category: string;
  score: number;
  max_score: number;
  detail: string;
}

export interface SecretFinding {
  file_path: string;
  line: number;
  kind: string;
  masked_preview: string;
}

export interface DependencyVuln {
  package: string;
  ecosystem: string;
  id: string;
  summary: string;
  advisory_url?: string | null;
}

export interface HealthScanData {
  analysis_id: string;
  overall_score: number;
  score_breakdown: HealthScoreCategory[];
  large_files: FileHotspotStat[];
  circular_dependencies: string[][];
  secret_findings: SecretFinding[];
  osv_checked: boolean;
  vulnerabilities: DependencyVuln[];
}

export interface PullRequestItem {
  number: number;
  title: string;
  body?: string | null;
  state: string;
  user_login: string;
  created_at: string;
  updated_at: string;
  draft: boolean;
  html_url: string;
  head_ref: string;
  base_ref: string;
}

export interface PullRequestFileDiff {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string | null;
}

export interface PullReviewData {
  pull_number: number;
  title: string;
  html_url: string;
  ai_enabled: boolean;
  review_markdown: string;
  changed_files: PullRequestFileDiff[];
}

export interface ContributorItem {
  login: string;
  avatar_url?: string | null;
  html_url?: string | null;
  contributions: number;
}

export interface AuthUser {
  login: string;
  name?: string | null;
  avatar_url?: string | null;
  html_url?: string | null;
}

export interface AuthStatusData {
  oauth_enabled: boolean;
  authenticated: boolean;
  user?: AuthUser | null;
}

export interface UserPublicRepo {
  full_name: string;
  html_url: string;
  description?: string | null;
  language?: string | null;
  stargazers_count: number;
  updated_at?: string | null;
}
