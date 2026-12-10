"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  MessageSquare,
  Sparkles,
  Tag,
  UserCheck,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/services/api";
import type { GitHubIssueItem } from "@/types/repomind";

type IssueFilter = "all" | "beginner" | "unassigned" | "docs" | "bug" | "enhancement";

export function IssuesView({
  analysisId,
  onOpenFile,
}: {
  analysisId: string;
  onOpenFile: (path: string) => void;
}) {
  const [issues, setIssues] = useState<GitHubIssueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<IssueFilter>("all");
  const [selectedIssue, setSelectedIssue] = useState<GitHubIssueItem | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [relevantFiles, setRelevantFiles] = useState<
    { file_path: string; start_line: number; end_line: number; github_url: string }[]
  >([]);
  const [matchedSymbols, setMatchedSymbols] = useState<string[]>([]);
  const [relatedGraphFiles, setRelatedGraphFiles] = useState<string[]>([]);
  const [confidenceNote, setConfidenceNote] = useState<string | null>(null);
  const [loadingGuidance, setLoadingGuidance] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getIssues(analysisId)
      .then((res) => setIssues(res.issues))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load issues"))
      .finally(() => setLoading(false));
  }, [analysisId]);

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      const lowerLabels = issue.labels.map((l) => l.toLowerCase());
      if (filter === "beginner") return issue.is_beginner_friendly;
      if (filter === "unassigned") return !issue.assignee;
      if (filter === "docs") return lowerLabels.some((l) => l.includes("doc"));
      if (filter === "bug") return lowerLabels.some((l) => l.includes("bug"));
      if (filter === "enhancement") return lowerLabels.some((l) => l.includes("enhanc") || l.includes("feature"));
      return true;
    });
  }, [issues, filter]);

  async function requestGuidance(issue: GitHubIssueItem) {
    setSelectedIssue(issue);
    setGuidance(null);
    setRelevantFiles([]);
    setMatchedSymbols([]);
    setRelatedGraphFiles([]);
    setConfidenceNote(null);
    setLoadingGuidance(true);
    try {
      const res = await api.getIssueGuidance(
        analysisId,
        issue.number,
        issue.title,
        issue.body,
        issue.labels
      );
      setGuidance(res.guidance_markdown);
      setRelevantFiles(res.relevant_files);
      setMatchedSymbols(res.matched_symbols || []);
      setRelatedGraphFiles(res.related_graph_files || []);
      setConfidenceNote(res.confidence_note || null);
    } catch (err) {
      setGuidance(err instanceof Error ? err.message : "Failed to generate guidance.");
    } finally {
      setLoadingGuidance(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "All Open" },
              { id: "beginner", label: "Beginner Friendly" },
              { id: "unassigned", label: "Unassigned" },
              { id: "docs", label: "Documentation" },
              { id: "bug", label: "Bug Fixes" },
              { id: "enhancement", label: "Enhancements" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === f.id
                  ? "bg-[#8B5CF6] text-white"
                  : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-[var(--text-secondary)] font-mono">
          {filteredIssues.length} verified open issues (PRs excluded)
        </span>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] p-6">
          <Loader2 className="w-4 h-4 animate-spin" /> Fetching open GitHub issues...
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-3 max-h-[70vh] overflow-y-auto pr-1">
          {!loading && filteredIssues.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 text-sm text-[var(--text-secondary)]">
              No open issues match this filter.
            </div>
          )}

          {filteredIssues.map((issue) => (
            <div
              key={issue.number}
              className={`rounded-2xl border p-4 space-y-2.5 transition-colors ${
                selectedIssue?.number === issue.number
                  ? "border-[#8B5CF6] bg-[#8B5CF6]/10"
                  : "border-[var(--border-color)] bg-[var(--bg-card)]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] font-mono">
                    <span>#{issue.number}</span>
                    {issue.is_beginner_friendly && (
                      <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E]">
                        Beginner Friendly
                      </span>
                    )}
                    {issue.assignee && (
                      <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                        <UserCheck className="w-3 h-3" /> {issue.assignee}
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-sm">{issue.title}</h3>
                </div>
                <a
                  href={issue.html_url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open issue on GitHub"
                  className="text-[var(--text-secondary)] hover:text-[#22D3EE]"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {issue.labels.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {issue.labels.map((lbl) => (
                    <span
                      key={lbl}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px]"
                    >
                      <Tag className="w-2.5 h-2.5 text-[#8B5CF6]" /> {lbl}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                  <MessageSquare className="w-3.5 h-3.5" /> {issue.comments_count} comments
                </span>
                <button
                  type="button"
                  onClick={() => requestGuidance(issue)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Contribution Guide
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Issue Guidance Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {!selectedIssue ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-sm text-[var(--text-secondary)] py-12 space-y-2">
              <AlertCircle className="w-6 h-6 text-[#8B5CF6]" />
              <p>Select an issue and click &ldquo;AI Contribution Guide&rdquo; to inspect.</p>
            </div>
          ) : (
            <>
              <div className="space-y-1 border-b border-[var(--border-color)] pb-3">
                <div className="text-xs font-mono text-[#22D3EE]">
                  Verified GitHub Issue #{selectedIssue.number}
                </div>
                <h3 className="font-semibold text-base">{selectedIssue.title}</h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Note: Always read recent GitHub comments before starting work; unassigned issues
                  may already have open PRs.
                </p>
              </div>

              {loadingGuidance && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
                  Analyzing issue against codebase...
                </div>
              )}

              {guidance && (
                <div className="space-y-3">
                  <div className="text-[11px] uppercase tracking-wider text-[#A78BFA] font-semibold">
                    AI-Generated Contribution Guidance
                  </div>
                  <div className="prose prose-invert prose-sm max-w-none text-[var(--text-secondary)]">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{guidance}</ReactMarkdown>
                  </div>
                </div>
              )}

              {confidenceNote && (
                <div className="rounded-lg bg-[#22D3EE]/10 border border-[#22D3EE]/30 px-3 py-2 text-[11px] text-[#22D3EE]">
                  {confidenceNote}
                </div>
              )}

              {relevantFiles.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-color)] space-y-2">
                  <div className="text-xs font-semibold">Candidate Files in Snapshot</div>
                  <div className="flex flex-wrap gap-2">
                    {relevantFiles.map((f, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onOpenFile(f.file_path)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#22D3EE] text-xs font-mono text-[#22D3EE] cursor-pointer"
                      >
                        {f.file_path}:{f.start_line}-{f.end_line}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedSymbols.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-xs font-semibold">Verified AST Symbols</div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedSymbols.map((sym, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-mono text-[#A78BFA]"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {relatedGraphFiles.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-xs font-semibold">1-Hop Dependency Neighbors</div>
                  <div className="flex flex-wrap gap-1.5">
                    {relatedGraphFiles.map((gf) => (
                      <button
                        key={gf}
                        type="button"
                        onClick={() => onOpenFile(gf)}
                        className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#8B5CF6] text-[11px] font-mono cursor-pointer"
                      >
                        {gf}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
