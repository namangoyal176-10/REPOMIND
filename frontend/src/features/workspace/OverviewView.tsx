"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCode2,
  Flame,
  GitFork,
  Network,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/services/api";
import type { InsightsData, OverviewData } from "@/types/repomind";

const CHART_COLORS = ["#8B5CF6", "#22D3EE", "#22C55E", "#F59E0B", "#EC4899", "#6366F1"];

export function OverviewView({
  data,
  onOpenFile,
}: {
  data: OverviewData;
  onOpenFile?: (path: string) => void;
}) {
  const [insights, setInsights] = useState<InsightsData | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getInsights(data.analysis_id)
      .then((res) => {
        if (!cancelled) setInsights(res);
      })
      .catch(() => {
        if (!cancelled) setInsights(null);
      });
    return () => {
      cancelled = true;
    };
  }, [data.analysis_id]);
  function exportMarkdownReport() {
    const lines = [
      `# RepoMind Analysis Report: ${data.full_name}`,
      "",
      `- **GitHub URL**: ${data.html_url}`,
      `- **Commit SHA**: \`${data.commit_sha}\``,
      `- **Stars**: ${data.stars_count} | **Forks**: ${data.forks_count} | **Open Issues**: ${data.open_issues_count}`,
      `- **License**: ${data.license_name || "Unspecified"}`,
      `- **Coverage**: ${data.coverage_note || ""}`,
      "",
      "## Languages",
      ...data.languages.map((l) => `- ${l.name}: ${l.percentage}%`),
      "",
      "## Detected Frameworks",
      data.detected_frameworks.length
        ? data.detected_frameworks.map((f) => `- ${f}`).join("\n")
        : "- None detected",
      "",
      "## AI Summary",
      data.ai_summary || "_AI summary not generated (GEMINI_API_KEY not configured)._",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.owner}-${data.name}-repomind-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold">{data.full_name}</h1>
              {data.is_archived && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-[#F59E0B]/15 text-[#F59E0B]">
                  <Archive className="w-3 h-3" /> Archived
                </span>
              )}
              {data.primary_language && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[#8B5CF6]/15 text-[#A78BFA]">
                  {data.primary_language}
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
              {data.description || "No repository description provided."}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--text-secondary)] font-mono">
              <span>Branch: {data.default_branch}</span>
              <span>Commit: {data.commit_sha.slice(0, 7)}</span>
              {data.license_name && (
                <span className="inline-flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5" /> {data.license_name}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={exportMarkdownReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[#8B5CF6] text-xs font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Report
            </button>
            <a
              href={data.html_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium transition-colors"
            >
              View on GitHub
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-[var(--border-color)]">
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3.5 border border-[var(--border-color)]">
            <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-[#F59E0B]" /> Stars
            </div>
            <div className="text-xl font-bold mt-1">{data.stars_count.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3.5 border border-[var(--border-color)]">
            <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
              <GitFork className="w-3.5 h-3.5 text-[#22D3EE]" /> Forks
            </div>
            <div className="text-xl font-bold mt-1">{data.forks_count.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3.5 border border-[var(--border-color)]">
            <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#8B5CF6]" /> Open Issues
            </div>
            <div className="text-xl font-bold mt-1">{data.open_issues_count.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3.5 border border-[var(--border-color)]">
            <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-[#22C55E]" /> Analyzed Files
            </div>
            <div className="text-xl font-bold mt-1">
              {data.analyzed_files_count}{" "}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                / {data.total_tree_files}
              </span>
            </div>
          </div>
        </div>

        {data.coverage_note && (
          <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-secondary)] bg-[var(--bg-secondary)] px-3.5 py-2.5 rounded-xl border border-[var(--border-color)]">
            {data.is_partial ? (
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            )}
            <span>{data.coverage_note}</span>
          </div>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <h2 className="text-base font-semibold mb-4">Language Distribution</h2>
          {data.languages.length > 0 ? (
            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.languages.slice(0, 6)}
                      dataKey="percentage"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {data.languages.slice(0, 6).map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#101018",
                        borderColor: "#272735",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {data.languages.slice(0, 6).map((lang, i) => (
                  <div key={lang.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                      />
                      {lang.name}
                    </span>
                    <span className="font-mono text-[var(--text-secondary)]">
                      {lang.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">No language bytes reported.</p>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <h2 className="text-base font-semibold mb-4">Top Directories (Analyzed Files)</h2>
          {data.directory_summary.length > 0 ? (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.directory_summary.slice(0, 8)} layout="vertical">
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fill: "#A1A1AA", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#101018",
                      borderColor: "#272735",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="file_count" fill="#22D3EE" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">No directory breakdown available.</p>
          )}
        </div>
      </div>

      {/* Frameworks & Dependencies */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
          <h2 className="text-base font-semibold">Detected Frameworks & Tools</h2>
          {data.detected_frameworks.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {data.detected_frameworks.map((fw) => (
                <span
                  key={fw}
                  className="px-3 py-1 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-xs font-medium text-[#A78BFA]"
                >
                  {fw}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              No standard framework manifest detected in analyzed files.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
          <h2 className="text-base font-semibold">
            Manifest Dependencies ({data.detected_dependencies.length})
          </h2>
          {data.detected_dependencies.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {data.detected_dependencies.map((dep) => (
                <span
                  key={dep}
                  className="px-2.5 py-1 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-mono"
                >
                  {dep}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">No manifest dependencies parsed.</p>
          )}
        </div>
      </div>

      {/* AI Summary */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
            AI Repository Summary
          </h2>
          <span className="text-[11px] px-2 py-0.5 rounded-full border border-[var(--border-color)] text-[var(--text-secondary)]">
            {data.ai_enabled ? "AI-Generated" : "AI Not Configured"}
          </span>
        </div>
        {data.ai_summary ? (
          <div className="prose prose-invert prose-sm max-w-none text-[var(--text-secondary)]">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.ai_summary}</ReactMarkdown>
          </div>
        ) : (
          <p className="text-sm text-[var(--text-secondary)]">
            Configure <code className="text-[#22D3EE]">GEMINI_API_KEY</code> in{" "}
            <code>backend/.env</code> to generate an AI architectural summary. All repository
            metrics, charts, file explorer, and dependency graphs above use verified GitHub and AST
            data.
          </p>
        )}
      </div>

      {/* Architecture Intelligence & Codebase Hotspots */}
      {insights && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#22D3EE]" />
              Architecture Intelligence &amp; Codebase Hotspots
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Computed from static AST &amp; dependency graph analysis
            </span>
          </div>

          {/* Codebase Footprint Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">Analyzed Lines</div>
              <div className="text-xl font-bold mt-1">{insights.total_lines.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">Parsed Symbols</div>
              <div className="text-xl font-bold mt-1">{insights.total_symbols.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">Internal Module Edges</div>
              <div className="text-xl font-bold mt-1 text-[#8B5CF6]">{insights.internal_edges}</div>
            </div>
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">External Package Edges</div>
              <div className="text-xl font-bold mt-1 text-[#22D3EE]">{insights.external_edges}</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Architectural Hubs */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Network className="w-4 h-4 text-[#8B5CF6]" />
                  Architectural Hubs (Most Imported)
                </h3>
                <span className="text-[11px] text-[var(--text-secondary)]">fan-in / fan-out</span>
              </div>
              {insights.central_modules.length > 0 ? (
                <div className="space-y-2">
                  {insights.central_modules.map((mod) => (
                    <button
                      key={mod.path}
                      type="button"
                      onClick={() => onOpenFile?.(mod.path)}
                      className="w-full text-left flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] hover:border-[#8B5CF6]/50 border border-transparent transition cursor-pointer"
                    >
                      <span className="text-xs font-mono truncate">{mod.path}</span>
                      <div className="flex items-center gap-2 shrink-0 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-[#8B5CF6]/15 text-[#A78BFA]">
                          {mod.in_degree} in
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#22D3EE]/15 text-[#22D3EE]">
                          {mod.out_degree} out
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  No internal module imports detected in analyzed files.
                </p>
              )}
            </div>

            {/* Largest / Densest Files */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[#F59E0B]" />
                  Codebase Hotspots (Lines &amp; Symbols)
                </h3>
                <span className="text-[11px] text-[var(--text-secondary)]">Click to inspect</span>
              </div>
              {insights.largest_files.length > 0 ? (
                <div className="space-y-2">
                  {insights.largest_files.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => onOpenFile?.(file.path)}
                      className="w-full text-left flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] hover:border-[#22D3EE]/50 border border-transparent transition cursor-pointer"
                    >
                      <span className="text-xs font-mono truncate">{file.path}</span>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-[var(--text-secondary)]">
                        <span>{file.line_count} lines</span>
                        <span>•</span>
                        <span>{file.symbol_count} symbols</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">No source files analyzed.</p>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Circular Dependency Detector */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                Circular Dependency Detector
              </h3>
              {insights.circular_dependencies.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3 py-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>0 internal circular import cycles detected across analyzed modules.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {insights.circular_dependencies.map((cycle, idx) => (
                    <div
                      key={idx}
                      className="text-xs font-mono bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg px-3 py-2 text-[#FBBF24] overflow-x-auto"
                    >
                      {cycle.join(" → ")}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contributor Readiness Signals */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
                Contributor Readiness Signals
              </h3>
              <div className="grid sm:grid-cols-2 gap-2">
                {insights.readiness_signals.map((sig) => (
                  <div
                    key={sig.key}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {sig.present ? (
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{sig.label}</div>
                        {sig.evidence_path && (
                          <div className="text-[10px] font-mono text-[var(--text-secondary)] truncate">
                            {sig.evidence_path}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
