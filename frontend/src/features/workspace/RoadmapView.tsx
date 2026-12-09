"use client";

import React, { useEffect, useState } from "react";
import { CheckSquare, Download, Loader2, Square } from "lucide-react";
import { api } from "@/services/api";
import type { RoadmapResponse } from "@/types/repomind";

export function RoadmapView({
  analysisId,
  onOpenFile,
}: {
  analysisId: string;
  onOpenFile: (path: string) => void;
}) {
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getRoadmap(analysisId)
      .then((res) => setRoadmap(res))
      .finally(() => setLoading(false));
  }, [analysisId]);

  async function toggleStep(stepId: string) {
    if (!roadmap) return;
    const exists = roadmap.completed_steps.includes(stepId);
    const next = exists
      ? roadmap.completed_steps.filter((id) => id !== stepId)
      : [...roadmap.completed_steps, stepId];

    setRoadmap({ ...roadmap, completed_steps: next });
    await api.updateRoadmapProgress(analysisId, next);
  }

  function exportMarkdown() {
    if (!roadmap) return;
    const lines = [
      "# Contribution Learning Roadmap",
      "",
      roadmap.overview,
      "",
      `## Required Languages: ${roadmap.required_languages.join(", ") || "N/A"}`,
      `## Frameworks: ${roadmap.required_frameworks.join(", ") || "N/A"}`,
      "",
      "## Checklist",
      ...roadmap.steps.map((s) => {
        const done = roadmap.completed_steps.includes(s.id) ? "x" : " ";
        return `- [${done}] **${s.title}** (${s.source_type}): ${s.description}`;
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "repomind-contribution-roadmap.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] p-6">
        <Loader2 className="w-4 h-4 animate-spin" /> Building personalized contribution roadmap...
      </div>
    );
  }

  if (!roadmap) return null;

  const progressPct = roadmap.steps.length
    ? Math.round((roadmap.completed_steps.length / roadmap.steps.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">Personalized Contribution Roadmap</h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl">{roadmap.overview}</p>
          </div>
          <button
            type="button"
            onClick={exportMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[#8B5CF6] text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Markdown
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>Onboarding Progress</span>
            <span className="font-mono">
              {roadmap.completed_steps.length} / {roadmap.steps.length} ({progressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {roadmap.steps.map((step) => {
          const checked = roadmap.completed_steps.includes(step.id);
          return (
            <div
              key={step.id}
              className={`rounded-2xl border p-5 transition-colors ${
                checked
                  ? "border-[#22C55E]/40 bg-[#22C55E]/5"
                  : "border-[var(--border-color)] bg-[var(--bg-card)]"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-label={`Mark ${step.title} complete`}
                  className="mt-0.5 text-[#8B5CF6] cursor-pointer"
                >
                  {checked ? (
                    <CheckSquare className="w-5 h-5 text-[#22C55E]" />
                  ) : (
                    <Square className="w-5 h-5" />
                  )}
                </button>
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className={`font-semibold text-sm ${checked ? "line-through opacity-75" : ""}`}>
                      {step.title}
                    </h3>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                        step.source_type === "verified_docs"
                          ? "bg-[#22D3EE]/15 text-[#22D3EE]"
                          : "bg-[#8B5CF6]/15 text-[#A78BFA]"
                      }`}
                    >
                      {step.source_type === "verified_docs" ? "Verified Docs" : "AI Recommended"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{step.description}</p>
                  {step.related_files.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {step.related_files.map((fp) => (
                        <button
                          key={fp}
                          type="button"
                          onClick={() => onOpenFile(fp)}
                          className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#22D3EE] text-[11px] font-mono text-[#22D3EE] cursor-pointer"
                        >
                          {fp}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
