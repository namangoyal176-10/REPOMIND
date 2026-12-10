"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileDiff,
  GitPullRequest,
  Loader2,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/services/api";
import type { PullRequestItem, PullReviewData } from "@/types/repomind";

export function PullReviewsView({ analysisId }: { analysisId: string }) {
  const [pulls, setPulls] = useState<PullRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPr, setSelectedPr] = useState<PullRequestItem | null>(null);
  const [review, setReview] = useState<PullReviewData | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getPulls(analysisId)
      .then((res) => {
        if (!cancelled) {
          setPulls(res.pulls);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load pull requests");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [analysisId]);

  async function handleReviewPr(pr: PullRequestItem) {
    setSelectedPr(pr);
    setReview(null);
    setReviewing(true);
    try {
      const res = await api.reviewPull(analysisId, pr.number);
      setReview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PR review failed");
    } finally {
      setReviewing(false);
    }
  }

  function handleCopyReview() {
    if (!review) return;
    navigator.clipboard.writeText(review.review_markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* PR List */}
      <div className="lg:col-span-5 space-y-3">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <GitPullRequest className="w-4 h-4 text-[#8B5CF6]" />
            Open Pull Requests ({pulls.length})
          </h2>
          <span className="text-[11px] text-[var(--text-secondary)]">Read-only</span>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
            Loading open pull requests from GitHub...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-[#EF4444]">
            {error}
          </div>
        ) : pulls.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-secondary)]">
            No open pull requests found for this repository.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[650px] overflow-y-auto pr-1">
            {pulls.map((pr) => (
              <div
                key={pr.number}
                onClick={() => handleReviewPr(pr)}
                className={`rounded-xl border p-4 cursor-pointer transition space-y-2 ${
                  selectedPr?.number === pr.number
                    ? "border-[#8B5CF6] bg-[#8B5CF6]/10"
                    : "border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[#8B5CF6]/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-semibold leading-snug">
                    <span className="font-mono text-[#22D3EE] mr-1.5">#{pr.number}</span>
                    {pr.title}
                  </div>
                  <a
                    href={pr.html_url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-[var(--text-secondary)] hover:text-[#22D3EE] shrink-0"
                    aria-label={`Open PR #${pr.number} on GitHub`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span>@{pr.user_login}</span>
                  <span>•</span>
                  <span className="font-mono">
                    {pr.head_ref} → {pr.base_ref}
                  </span>
                  {pr.draft && (
                    <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B]">
                      Draft
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* PR Diff & AI Review */}
      <div className="lg:col-span-7 space-y-4">
        {!selectedPr ? (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center space-y-2">
            <FileDiff className="w-8 h-8 text-[#8B5CF6] mx-auto" />
            <h3 className="text-sm font-semibold">Select a Pull Request to Inspect Diff &amp; AI Review</h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              RepoMind fetches real changed files and unified diff patches from GitHub and generates a diff-grounded code review without publishing anything to GitHub.
            </p>
          </div>
        ) : reviewing ? (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8B5CF6]" />
            Inspecting PR #{selectedPr.number} diff and generating grounded review...
          </div>
        ) : review ? (
          <>
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
                  Diff-Grounded Code Review — #{review.pull_number}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyReview}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-color)] text-xs cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                AI-generated from actual diff hunks; never auto-published to GitHub.
              </p>
              <div className="prose prose-invert prose-sm max-w-none text-[var(--text-secondary)]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{review.review_markdown}</ReactMarkdown>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Changed Files ({review.changed_files.length})
              </h4>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {review.changed_files.map((f) => (
                  <div
                    key={f.filename}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-[var(--border-color)] flex items-center justify-between text-xs font-mono">
                      <span className="truncate">{f.filename}</span>
                      <span className="shrink-0">
                        <span className="text-[#22C55E]">+{f.additions}</span>{" "}
                        <span className="text-[#EF4444]">-{f.deletions}</span>
                      </span>
                    </div>
                    {f.patch && (
                      <pre className="p-3 text-[11px] font-mono overflow-x-auto text-[var(--text-secondary)] leading-relaxed">
                        {f.patch}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
