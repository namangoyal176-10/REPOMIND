"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  ExternalLink,
  GitFork,
  Layers,
  Loader2,
  Package,
  Star,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/services/api";
import type { CompareData, SavedAnalysisItem } from "@/types/repomind";

export function CompareView({
  currentAnalysisId,
  onSelectAnalysis,
}: {
  currentAnalysisId?: string | null;
  onSelectAnalysis: (id: string) => void;
}) {
  const [analyses, setAnalyses] = useState<SavedAnalysisItem[]>([]);
  const [leftId, setLeftId] = useState<string>("");
  const [rightId, setRightId] = useState<string>("");
  const [data, setData] = useState<CompareData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listAnalyses()
      .then((items) => {
        const completed = items.filter((i) => i.status === "completed");
        setAnalyses(completed);
        if (completed.length >= 2) {
          const defaultLeft =
            currentAnalysisId && completed.some((c) => c.analysis_id === currentAnalysisId)
              ? currentAnalysisId
              : completed[0].analysis_id;
          const defaultRight =
            completed.find((c) => c.analysis_id !== defaultLeft)?.analysis_id ||
            completed[1].analysis_id;
          setLeftId(defaultLeft);
          setRightId(defaultRight);
        } else if (completed.length === 1) {
          setLeftId(completed[0].analysis_id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load saved analyses");
      });
  }, [currentAnalysisId]);

  useEffect(() => {
    if (!leftId || !rightId || leftId === rightId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .compareAnalyses(leftId, rightId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Comparison failed");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [leftId, rightId]);

  if (analyses.length < 2) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center space-y-3">
        <ArrowLeftRight className="w-8 h-8 text-[#8B5CF6] mx-auto" />
        <h2 className="text-lg font-semibold">Compare Two Repositories</h2>
        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
          Analyze at least two public GitHub repositories to unlock side-by-side architecture,
          codebase footprint, and dependency comparison.
        </p>
      </div>
    );
  }

  const chartData = data
    ? [
        {
          metric: "Analyzed Files",
          [data.left.full_name]: data.left.analyzed_files_count,
          [data.right.full_name]: data.right.analyzed_files_count,
        },
        {
          metric: "Parsed Symbols",
          [data.left.full_name]: data.left.total_symbols,
          [data.right.full_name]: data.right.total_symbols,
        },
        {
          metric: "Internal Edges",
          [data.left.full_name]: data.left.internal_edges,
          [data.right.full_name]: data.right.internal_edges,
        },
        {
          metric: "External Edges",
          [data.left.full_name]: data.left.external_edges,
          [data.right.full_name]: data.right.external_edges,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-[#8B5CF6]" />
            Side-by-Side Repository Comparison
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            Verified GitHub &amp; AST metrics
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="text-[var(--text-secondary)] font-medium">Repository A</span>
            <select
              value={leftId}
              onChange={(e) => setLeftId(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2.5 text-sm outline-none focus:border-[#8B5CF6]"
            >
              {analyses.map((a) => (
                <option key={a.analysis_id} value={a.analysis_id}>
                  {a.repository_full_name} ({a.analyzed_files_count} files)
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-[var(--text-secondary)] font-medium">Repository B</span>
            <select
              value={rightId}
              onChange={(e) => setRightId(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2.5 text-sm outline-none focus:border-[#22D3EE]"
            >
              {analyses.map((a) => (
                <option key={a.analysis_id} value={a.analysis_id}>
                  {a.repository_full_name} ({a.analyzed_files_count} files)
                </option>
              ))}
            </select>
          </label>
        </div>

        {leftId === rightId && (
          <p className="text-xs text-[#F59E0B]">
            Select two different repositories to compare them side-by-side.
          </p>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12 text-sm text-[var(--text-secondary)]">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-[#8B5CF6]" />
          Computing comparison...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {data && !loading && (
        <>
          {/* Side-by-side summary cards */}
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { repo: data.left, accent: "#8B5CF6" },
              { repo: data.right, accent: "#22D3EE" },
            ].map(({ repo, accent }) => (
              <div
                key={repo.analysis_id}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectAnalysis(repo.analysis_id)}
                      className="text-base font-semibold hover:underline text-left cursor-pointer"
                      style={{ color: accent }}
                    >
                      {repo.full_name}
                    </button>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                      {repo.description || "No description provided."}
                    </p>
                  </div>
                  <a
                    href={repo.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)]"
                    aria-label={`Open ${repo.full_name} on GitHub`}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                    <div className="text-[var(--text-secondary)] flex items-center gap-1">
                      <Star className="w-3 h-3 text-[#F59E0B]" /> Stars
                    </div>
                    <div className="font-semibold mt-0.5">{repo.stars_count.toLocaleString()}</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                    <div className="text-[var(--text-secondary)] flex items-center gap-1">
                      <GitFork className="w-3 h-3 text-[#22D3EE]" /> Forks
                    </div>
                    <div className="font-semibold mt-0.5">{repo.forks_count.toLocaleString()}</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                    <div className="text-[var(--text-secondary)]">Lines</div>
                    <div className="font-semibold mt-0.5">{repo.total_lines.toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                    {repo.primary_language || "Mixed"}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                    {repo.license_name || "No license"}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                    {repo.analyzed_files_count} files • {repo.total_symbols} symbols
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Comparison Chart */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#22D3EE]" />
              Codebase Scale &amp; Modularity Comparison
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="metric" stroke="#A1A1AA" fontSize={12} />
                  <YAxis stroke="#A1A1AA" fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey={data.left.full_name} fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey={data.right.full_name} fill="#22D3EE" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Shared Dependencies & Frameworks */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Package className="w-4 h-4 text-[#22C55E]" />
              Shared Stack &amp; Dependencies
            </h3>
            <div className="flex flex-wrap gap-2">
              {data.shared_frameworks.map((fw) => (
                <span
                  key={`fw-${fw}`}
                  className="px-2.5 py-1 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-xs font-medium text-[#A78BFA]"
                >
                  {fw}
                </span>
              ))}
              {data.shared_dependencies.map((dep) => (
                <span
                  key={`dep-${dep}`}
                  className="px-2.5 py-1 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-mono"
                >
                  {dep}
                </span>
              ))}
              {data.shared_frameworks.length === 0 && data.shared_dependencies.length === 0 && (
                <p className="text-xs text-[var(--text-secondary)]">
                  No overlapping frameworks or manifest dependencies detected between these two repositories.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
