import type {
  AnalysisStatus,
  AnalyzeResponse,
  AuthStatusData,
  ChatResponse,
  CompareData,
  ContributorItem,
  GitHubIssueItem,
  GraphResponse,
  HealthScanData,
  HealthStatus,
  InsightsData,
  OverviewData,
  PullRequestItem,
  PullReviewData,
  RoadmapResponse,
  SavedAnalysisItem,
  SearchResponse,
  SourceFileDetail,
  TreeNode,
  UserPublicRepo,
} from "@/types/repomind";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) detail = body.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthStatus>("/health"),

  analyzeRepository: (url: string, force_refresh = false) =>
    request<AnalyzeResponse>("/api/v1/repositories/analyze", {
      method: "POST",
      body: JSON.stringify({ url, force_refresh }),
    }),

  listAnalyses: () => request<SavedAnalysisItem[]>("/api/v1/analyses"),

  toggleFavorite: (analysisId: string) =>
    request<{ is_favorite: boolean }>(`/api/v1/analyses/${analysisId}/favorite`, {
      method: "POST",
    }),

  deleteAnalysis: (analysisId: string) =>
    request<{ deleted: boolean }>(`/api/v1/analyses/${analysisId}`, {
      method: "DELETE",
    }),

  getStatus: (analysisId: string) =>
    request<AnalysisStatus>(`/api/v1/analyses/${analysisId}/status`),

  getOverview: (analysisId: string) =>
    request<OverviewData>(`/api/v1/analyses/${analysisId}/overview`),

  getTree: (analysisId: string) =>
    request<{ analysis_id: string; commit_sha: string; tree: TreeNode[] }>(
      `/api/v1/analyses/${analysisId}/tree`
    ),

  getFile: (analysisId: string, path: string) =>
    request<SourceFileDetail>(
      `/api/v1/analyses/${analysisId}/files?path=${encodeURIComponent(path)}`
    ),

  getGraph: (analysisId: string) =>
    request<GraphResponse>(`/api/v1/analyses/${analysisId}/graph`),

  getInsights: (analysisId: string) =>
    request<InsightsData>(`/api/v1/analyses/${analysisId}/insights`),

  compareAnalyses: (leftId: string, rightId: string) =>
    request<CompareData>(
      `/api/v1/analyses/compare?left_id=${encodeURIComponent(leftId)}&right_id=${encodeURIComponent(rightId)}`
    ),

  explainFile: (
    analysisId: string,
    file_path: string,
    selected_code?: string
  ) =>
    request<{
      file_path: string;
      explanation: string;
      ai_enabled: boolean;
    }>(`/api/v1/analyses/${analysisId}/explain`, {
      method: "POST",
      body: JSON.stringify({ file_path, selected_code }),
    }),

  chat: (analysisId: string, message: string, conversation_id?: string) =>
    request<ChatResponse>(`/api/v1/analyses/${analysisId}/chat`, {
      method: "POST",
      body: JSON.stringify({ message, conversation_id }),
    }),

  search: (
    analysisId: string,
    query: string,
    mode: "auto" | "keyword" | "semantic" = "auto",
    language?: string,
    directory?: string
  ) =>
    request<SearchResponse>(`/api/v1/analyses/${analysisId}/search`, {
      method: "POST",
      body: JSON.stringify({ query, mode, language, directory }),
    }),

  getIssues: (analysisId: string) =>
    request<{
      analysis_id: string;
      repository_full_name: string;
      issues: GitHubIssueItem[];
    }>(`/api/v1/analyses/${analysisId}/issues`),

  getIssueGuidance: (
    analysisId: string,
    issue_number: number,
    issue_title: string,
    issue_body?: string | null,
    labels: string[] = []
  ) =>
    request<{
      issue_number: number;
      ai_enabled: boolean;
      guidance_markdown: string;
      matched_symbols?: string[];
      related_graph_files?: string[];
      confidence_note?: string | null;
      relevant_files: {
        file_path: string;
        start_line: number;
        end_line: number;
        github_url: string;
      }[];
    }>(`/api/v1/analyses/${analysisId}/issues/guidance`, {
      method: "POST",
      body: JSON.stringify({ issue_number, issue_title, issue_body, labels }),
    }),

  getRoadmap: (analysisId: string) =>
    request<RoadmapResponse>(`/api/v1/analyses/${analysisId}/roadmap`, {
      method: "POST",
    }),

  updateRoadmapProgress: (analysisId: string, completed_steps: string[]) =>
    request<{ completed_steps: string[] }>(
      `/api/v1/analyses/${analysisId}/roadmap/progress`,
      {
        method: "PUT",
        body: JSON.stringify({ completed_steps }),
      }
    ),

  getHealthScan: (analysisId: string) =>
    request<HealthScanData>(`/api/v1/analyses/${analysisId}/health-scan`),

  getPulls: (analysisId: string) =>
    request<{
      analysis_id: string;
      repository_full_name: string;
      pulls: PullRequestItem[];
    }>(`/api/v1/analyses/${analysisId}/pulls`),

  reviewPull: (analysisId: string, pullNumber: number) =>
    request<PullReviewData>(
      `/api/v1/analyses/${analysisId}/pulls/${pullNumber}/review`,
      { method: "POST" }
    ),

  getContributors: (analysisId: string) =>
    request<ContributorItem[]>(`/api/v1/analyses/${analysisId}/contributors`),

  getAuthStatus: () => request<AuthStatusData>("/api/v1/auth/status"),

  getUserRepos: () => request<UserPublicRepo[]>("/api/v1/auth/repos"),

  logout: () =>
    request<{ authenticated: boolean }>("/api/v1/auth/logout", {
      method: "POST",
    }),

  getGitHubLoginUrl: () => `${API_BASE}/api/v1/auth/github/login`,
};
