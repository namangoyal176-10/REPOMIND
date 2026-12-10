"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Github,
  LogOut,
  Star,
  Trash2,
} from "lucide-react";
import { api } from "@/services/api";
import type {
  AuthStatusData,
  HealthStatus,
  SavedAnalysisItem,
  UserPublicRepo,
} from "@/types/repomind";

export function SavedAnalysesView({
  onSelectAnalysis,
  onAnalyzeUrl,
}: {
  onSelectAnalysis: (analysisId: string) => void;
  onAnalyzeUrl?: (url: string) => void;
}) {
  const [items, setItems] = useState<SavedAnalysisItem[]>([]);
  const [auth, setAuth] = useState<AuthStatusData | null>(null);
  const [userRepos, setUserRepos] = useState<UserPublicRepo[]>([]);

  function load() {
    api.listAnalyses().then(setItems).catch(() => {});
  }

  useEffect(() => {
    load();
    api
      .getAuthStatus()
      .then((res) => {
        setAuth(res);
        if (res.authenticated) {
          api.getUserRepos().then(setUserRepos).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  async function handleLogout() {
    await api.logout();
    setAuth((prev) => (prev ? { ...prev, authenticated: false, user: null } : null));
    setUserRepos([]);
  }

  async function toggleFav(id: string) {
    await api.toggleFavorite(id);
    load();
  }

  async function remove(id: string) {
    await api.deleteAnalysis(id);
    load();
  }

  return (
    <div className="space-y-6">
      {/* Developer Profile / GitHub OAuth Card */}
      {auth && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 flex flex-wrap items-center justify-between gap-4">
          {auth.authenticated && auth.user ? (
            <div className="flex items-center gap-3">
              {auth.user.avatar_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={auth.user.avatar_url}
                  alt={auth.user.login}
                  className="w-10 h-10 rounded-full border border-[var(--border-color)]"
                />
              )}
              <div>
                <div className="text-sm font-semibold">
                  {auth.user.name || auth.user.login}{" "}
                  <span className="text-xs font-mono text-[var(--text-secondary)]">
                    @{auth.user.login}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Signed in with GitHub OAuth
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-0.5">
              <div className="text-sm font-semibold flex items-center gap-2">
                <Github className="w-4 h-4 text-[#8B5CF6]" />
                Developer Workspace
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {auth.oauth_enabled
                  ? "Sign in with GitHub to view and analyze your public repositories with one click."
                  : "Running in public workspace mode. Set GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET in backend/.env to enable GitHub OAuth."}
              </p>
            </div>
          )}

          {auth.authenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] hover:border-[#EF4444]/60 text-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : auth.oauth_enabled ? (
            <a
              href={api.getGitHubLoginUrl()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
            >
              <Github className="w-4 h-4" />
              Sign in with GitHub
            </a>
          ) : null}
        </div>
      )}

      {/* Signed-in User's Public Repositories */}
      {userRepos.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Your Public GitHub Repositories</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {userRepos.slice(0, 6).map((repo) => (
              <div
                key={repo.full_name}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-semibold truncate">{repo.full_name}</div>
                  <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 mt-1">
                    {repo.description || "No description"}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-[var(--text-secondary)]">
                    {repo.language || "Mixed"} • ★ {repo.stargazers_count}
                  </span>
                  {onAnalyzeUrl && (
                    <button
                      type="button"
                      onClick={() => onAnalyzeUrl(repo.html_url)}
                      className="text-[#22D3EE] hover:underline font-medium cursor-pointer"
                    >
                      Analyze →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <h2 className="text-xl font-bold">Saved &amp; Recent Analyses</h2>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-secondary)]">
          No saved repository analyses yet. Analyze a GitHub URL above to begin.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.analysis_id}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-base truncate">
                    {item.repository_full_name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => toggleFav(item.analysis_id)}
                    aria-label="Toggle favorite"
                    className="cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        item.is_favorite
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    />
                  </button>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                  {item.description || "No description"}
                </p>
                <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-secondary)] pt-1">
                  <span>{item.primary_language || "Multi"}</span>
                  <span>{item.analyzed_files_count} files</span>
                  <span>{item.status}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
                <button
                  type="button"
                  onClick={() => onSelectAnalysis(item.analysis_id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE] hover:underline cursor-pointer"
                >
                  Open Analysis <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(item.analysis_id)}
                  aria-label="Delete analysis"
                  className="text-[var(--text-secondary)] hover:text-[#EF4444] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsView() {
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
  }, []);

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold">Workspace Settings & System Status</h2>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <h3 className="font-semibold text-base">Backend Integration Status</h3>
        {health ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">API Health</span>
              <span className="inline-flex items-center gap-1.5 text-[#22C55E] font-mono">
                <CheckCircle2 className="w-4 h-4" /> {health.status} (v{health.version})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Database Engine</span>
              <span className="font-mono text-[#22D3EE]">{health.database_type}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Gemini AI Provider</span>
              {health.ai_enabled ? (
                <span className="text-[#22C55E] font-mono">Configured</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#F59E0B] font-mono">
                  <AlertTriangle className="w-4 h-4" /> Unset (GEMINI_API_KEY)
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">GitHub API Token</span>
              <span className="font-mono">
                {health.github_token_configured ? "Configured (5,000 req/hr)" : "Unauthenticated (60 req/hr)"}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#EF4444]">Unable to reach backend /health endpoint.</p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
        <h3 className="font-semibold text-base">Keyboard Shortcuts</h3>
        <div className="grid sm:grid-cols-2 gap-2 text-xs">
          <div className="flex justify-between p-2.5 rounded-lg bg-[var(--bg-secondary)]">
            <span>Open Command Palette</span>
            <kbd className="font-mono text-[#22D3EE]">⌘K / Ctrl+K</kbd>
          </div>
          <div className="flex justify-between p-2.5 rounded-lg bg-[var(--bg-secondary)]">
            <span>Close Dialogs</span>
            <kbd className="font-mono text-[#22D3EE]">Esc</kbd>
          </div>
        </div>
      </div>
    </div>
  );
}
