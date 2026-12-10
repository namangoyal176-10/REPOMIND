"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  Bookmark,
  Bot,
  ChevronLeft,
  ChevronRight,
  Command,
  Compass,
  FolderTree,
  GitBranch,
  GitPullRequest,
  Github,
  LayoutDashboard,
  Loader2,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { RepoMindLogo } from "@/components/Logo";
import { useTheme } from "@/components/ThemeProvider";
import { api } from "@/services/api";
import type { AnalysisStatus, OverviewData } from "@/types/repomind";
import { OverviewView } from "@/features/workspace/OverviewView";
import { FileExplorerView } from "@/features/workspace/FileExplorerView";
import { ArchitectureView } from "@/features/workspace/ArchitectureView";
import { AiAssistantView } from "@/features/workspace/AiAssistantView";
import { CodeSearchView } from "@/features/workspace/CodeSearchView";
import { IssuesView } from "@/features/workspace/IssuesView";
import { RoadmapView } from "@/features/workspace/RoadmapView";
import { CompareView } from "@/features/workspace/CompareView";
import { HealthSecurityView } from "@/features/workspace/HealthSecurityView";
import { PullReviewsView } from "@/features/workspace/PullReviewsView";
import {
  SavedAnalysesView,
  SettingsView,
} from "@/features/workspace/SavedAndSettingsViews";

type WorkspaceTab =
  | "overview"
  | "explorer"
  | "architecture"
  | "health"
  | "assistant"
  | "search"
  | "issues"
  | "pulls"
  | "roadmap"
  | "compare"
  | "saved"
  | "settings";

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ElementType; requiresRepo?: boolean }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, requiresRepo: true },
  { id: "explorer", label: "File Explorer", icon: FolderTree, requiresRepo: true },
  { id: "architecture", label: "Architecture", icon: GitBranch, requiresRepo: true },
  { id: "health", label: "Health & Security", icon: ShieldCheck, requiresRepo: true },
  { id: "assistant", label: "AI Assistant", icon: Bot, requiresRepo: true },
  { id: "search", label: "Code Search", icon: Search, requiresRepo: true },
  { id: "issues", label: "Open Issues", icon: AlertCircle, requiresRepo: true },
  { id: "pulls", label: "PR Reviews", icon: GitPullRequest, requiresRepo: true },
  { id: "roadmap", label: "Contribution Roadmap", icon: Compass, requiresRepo: true },
  { id: "compare", label: "Compare Repos", icon: ArrowLeftRight },
  { id: "saved", label: "Saved Analyses", icon: Bookmark },
  { id: "settings", label: "Settings", icon: Settings },
];

function WorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();

  const initialId = searchParams.get("analysisId");
  const [analysisId, setAnalysisId] = useState<string | null>(initialId);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialId ? "overview" : "saved");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [repoInput, setRepoInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [status, setStatus] = useState<AnalysisStatus | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [pollTrigger, setPollTrigger] = useState(0);

  // Sync URL query param
  useEffect(() => {
    const paramId = searchParams.get("analysisId");
    if (paramId) {
      setAnalysisId((prev) => {
        if (prev !== paramId) {
          setActiveTab("overview");
          return paramId;
        }
        return prev;
      });
    }
  }, [searchParams]);

  // Keyboard shortcut Cmd/Ctrl+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Poll analysis status until completed/failed
  useEffect(() => {
    if (!analysisId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      if (!analysisId || cancelled) return;
      try {
        const st = await api.getStatus(analysisId);
        if (cancelled) return;
        setStatus(st);
        if (st.status === "completed") {
          const ov = await api.getOverview(analysisId);
          if (!cancelled) setOverview(ov);
        } else if (st.status === "pending" || st.status === "processing") {
          timer = setTimeout(poll, 1400);
        }
      } catch (err) {
        if (!cancelled) {
          setSubmitError(err instanceof Error ? err.message : "Failed to load analysis.");
        }
      }
    }

    setSubmitError(null);
    setStatus(null);
    setOverview(null);
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [analysisId, pollTrigger]);

  async function handleAnalyzeSubmit(forceRefresh = false) {
    const url = repoInput.trim() || overview?.html_url || "";
    if (!url) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await api.analyzeRepository(url, forceRefresh);
      setAnalysisId(res.analysis_id);
      setActiveTab("overview");
      router.replace(`/workspace?analysisId=${encodeURIComponent(res.analysis_id)}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Analysis request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function openFileInExplorer(path: string) {
    setSelectedFilePath(path);
    setActiveTab("explorer");
  }

  function selectSavedAnalysis(id: string) {
    setAnalysisId(id);
    setActiveTab("overview");
    router.replace(`/workspace?analysisId=${encodeURIComponent(id)}`);
  }

  const isProcessing = status && (status.status === "pending" || status.status === "processing");
  const isFailed = status && status.status === "failed";

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen border-r border-[var(--border-color)] bg-[var(--bg-secondary)] flex flex-col transition-all ${
          sidebarCollapsed ? "w-16" : "w-64"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="h-16 px-4 border-b border-[var(--border-color)] flex items-center justify-between">
          <Link href="/" className="overflow-hidden">
            <RepoMindLogo showText={!sidebarCollapsed} size={28} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-lg hover:bg-[var(--bg-card)] text-[var(--text-secondary)] cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close mobile menu"
            className="lg:hidden p-1.5 rounded-lg text-[var(--text-secondary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const disabled = Boolean(item.requiresRepo && !analysisId);
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#8B5CF6]/20 text-[var(--text-primary)] border border-[#8B5CF6]/40"
                    : disabled
                    ? "text-[var(--text-secondary)] opacity-40 cursor-not-allowed"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] cursor-pointer"
                }`}
              >
                <item.icon className={`w-4 h-4 shrink-0 ${active ? "text-[#8B5CF6]" : ""}`} />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-color)] bg-[var(--bg-primary)]/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-[var(--border-color)]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAnalyzeSubmit(false);
              }}
              className="flex items-center gap-2 flex-1 max-w-xl"
            >
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] focus-within:border-[#8B5CF6] flex-1">
                <Github className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                <input
                  type="url"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder={overview ? overview.html_url : "https://github.com/owner/repo"}
                  aria-label="Analyze GitHub repository URL"
                  className="w-full bg-transparent text-xs sm:text-sm font-mono focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-1.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs sm:text-sm font-medium shrink-0 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Analyze"}
              </button>
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {overview && (
              <button
                type="button"
                onClick={() => handleAnalyzeSubmit(true)}
                title="Refresh analysis"
                aria-label="Refresh analysis"
                className="p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[#8B5CF6] text-[var(--text-secondary)] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Command className="w-3.5 h-3.5" />
              <span>K</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444] flex flex-wrap items-center justify-between gap-3"
            >
              <span>{submitError}</span>
              <div className="flex items-center gap-2">
                {analysisId && (
                  <button
                    type="button"
                    onClick={() => setPollTrigger((n) => n + 1)}
                    className="px-3 py-1 rounded-lg border border-[#EF4444]/40 hover:bg-[#EF4444]/15 text-xs font-medium cursor-pointer"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab("saved")}
                  className="px-3 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs font-medium cursor-pointer"
                >
                  Saved Analyses
                </button>
              </div>
            </div>
          )}

          {analysisId && !status && !submitError && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 flex items-center gap-3 text-sm text-[var(--text-secondary)]">
              <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
              <span>Loading repository analysis...</span>
            </div>
          )}

          {isProcessing && status && (
            <div className="rounded-2xl border border-[#8B5CF6]/40 bg-[var(--bg-card)] p-6 space-y-3">
              <div className="flex items-center justify-between text-sm font-medium">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
                  {status.progress_stage}
                </span>
                <span className="font-mono text-[#22D3EE]">{status.progress_percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] transition-all duration-300"
                  style={{ width: `${status.progress_percent}%` }}
                />
              </div>
            </div>
          )}

          {isFailed && status && (
            <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-6 space-y-2">
              <h2 className="font-semibold text-[#EF4444]">Repository Analysis Failed</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {status.error_message || "An error occurred while analyzing this repository."}
              </p>
            </div>
          )}

          {activeTab === "compare" && (
            <CompareView
              currentAnalysisId={analysisId}
              onSelectAnalysis={selectSavedAnalysis}
            />
          )}
          {activeTab === "saved" && (
            <SavedAnalysesView
              onSelectAnalysis={selectSavedAnalysis}
              onAnalyzeUrl={(url) => {
                setRepoInput(url);
                api.analyzeRepository(url).then((res) => {
                  setAnalysisId(res.analysis_id);
                  setActiveTab("overview");
                  router.replace(`/workspace?analysisId=${encodeURIComponent(res.analysis_id)}`);
                }).catch((err) => {
                  setSubmitError(err instanceof Error ? err.message : "Analysis request failed.");
                });
              }}
            />
          )}
          {activeTab === "settings" && <SettingsView />}

          {activeTab !== "saved" && activeTab !== "settings" && activeTab !== "compare" && overview && (
            <>
              {activeTab === "overview" && (
                <OverviewView data={overview} onOpenFile={openFileInExplorer} />
              )}
              {activeTab === "explorer" && (
                <FileExplorerView
                  analysisId={overview.analysis_id}
                  initialFilePath={selectedFilePath}
                />
              )}
              {activeTab === "architecture" && (
                <ArchitectureView
                  analysisId={overview.analysis_id}
                  onOpenFile={openFileInExplorer}
                />
              )}
              {activeTab === "health" && (
                <HealthSecurityView
                  analysisId={overview.analysis_id}
                  onOpenFile={openFileInExplorer}
                />
              )}
              {activeTab === "pulls" && (
                <PullReviewsView analysisId={overview.analysis_id} />
              )}
              {activeTab === "assistant" && (
                <AiAssistantView
                  analysisId={overview.analysis_id}
                  aiEnabled={overview.ai_enabled}
                  onOpenFile={openFileInExplorer}
                />
              )}
              {activeTab === "search" && (
                <CodeSearchView
                  analysisId={overview.analysis_id}
                  languages={overview.languages.map((l) => l.name)}
                  onOpenFile={openFileInExplorer}
                />
              )}
              {activeTab === "issues" && (
                <IssuesView
                  analysisId={overview.analysis_id}
                  onOpenFile={openFileInExplorer}
                />
              )}
              {activeTab === "roadmap" && (
                <RoadmapView
                  analysisId={overview.analysis_id}
                  onOpenFile={openFileInExplorer}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Command Palette Modal */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-24 p-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--border-color)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Quick Navigation</span>
              <kbd className="font-mono">ESC</kbd>
            </div>
            <div className="p-2 space-y-1">
              {NAV_ITEMS.map((item) => {
                const disabled = Boolean(item.requiresRepo && !analysisId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setActiveTab(item.id);
                      setCmdOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm hover:bg-[var(--bg-secondary)] disabled:opacity-40 text-left cursor-pointer"
                  >
                    <item.icon className="w-4 h-4 text-[#8B5CF6]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] text-[var(--text-secondary)]">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading RepoMind Workspace...
        </div>
      }
    >
      <WorkspaceContent />
    </Suspense>
  );
}
