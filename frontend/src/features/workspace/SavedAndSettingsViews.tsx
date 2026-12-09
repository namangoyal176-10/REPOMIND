"use client";

import React, { useEffect, useState } from "react";
import { Star, Trash2, ArrowUpRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { api } from "@/services/api";
import type { HealthStatus, SavedAnalysisItem } from "@/types/repomind";

export function SavedAnalysesView({
  onSelectAnalysis,
}: {
  onSelectAnalysis: (analysisId: string) => void;
}) {
  const [items, setItems] = useState<SavedAnalysisItem[]>([]);

  function load() {
    api.listAnalyses().then(setItems);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleFav(id: string) {
    await api.toggleFavorite(id);
    load();
  }

  async function remove(id: string) {
    await api.deleteAnalysis(id);
    load();
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Saved & Recent Analyses</h2>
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
