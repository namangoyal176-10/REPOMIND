"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileWarning,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/services/api";
import type { HealthScanData } from "@/types/repomind";

export function HealthSecurityView({
  analysisId,
  onOpenFile,
}: {
  analysisId: string;
  onOpenFile: (path: string) => void;
}) {
  const [data, setData] = useState<HealthScanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getHealthScan(analysisId)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Health scan failed");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [analysisId]);

  function exportJsonReport() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `repomind-health-${analysisId.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
        <Loader2 className="w-5 h-5 animate-spin text-[#8B5CF6]" />
        Running deterministic health, secret hygiene, and OSV.dev advisory scan...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-6 text-sm text-[#EF4444]">
        {error || "Unable to load health scan."}
      </div>
    );
  }

  const scoreColor =
    data.overall_score >= 80
      ? "text-[#22C55E]"
      : data.overall_score >= 55
        ? "text-[#F59E0B]"
        : "text-[#EF4444]";

  return (
    <div className="space-y-6">
      {/* Score Header */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#22C55E]" />
            Explainable Repository Health &amp; Security Score
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Computed deterministically from documentation, tests, CI/CD, AST complexity, secret hygiene, and OSV.dev advisories.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className={`text-3xl font-bold ${scoreColor}`}>
              {data.overall_score}
              <span className="text-sm font-normal text-[var(--text-secondary)]">/100</span>
            </div>
          </div>
          <button
            type="button"
            onClick={exportJsonReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] hover:border-[#8B5CF6] text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="grid md:grid-cols-2 gap-4">
        {data.score_breakdown.map((cat) => {
          const pct = Math.round((cat.score / Math.max(1, cat.max_score)) * 100);
          return (
            <div
              key={cat.category}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>{cat.category}</span>
                <span className="font-mono text-[#22D3EE]">
                  {cat.score}/{cat.max_score}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{cat.detail}</p>
            </div>
          );
        })}
      </div>

      {/* OSV Dependency Vulnerabilities */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
            Dependency Vulnerabilities (OSV.dev)
          </h3>
          <span className="text-[11px] text-[var(--text-secondary)]">
            {data.osv_checked ? "Live OSV.dev check completed" : "OSV.dev unreachable (skipped)"}
          </span>
        </div>

        {data.vulnerabilities.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {data.osv_checked
                ? "No known advisories matched for parsed manifest packages."
                : "OSV.dev could not be reached; no local advisories cached."}
            </span>
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {data.vulnerabilities.map((v, idx) => (
              <div
                key={`${v.package}-${v.id}-${idx}`}
                className="flex flex-wrap items-start justify-between gap-3 px-3 py-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs"
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="font-mono font-semibold text-[#F59E0B]">
                    {v.package} ({v.ecosystem}) — {v.id}
                  </div>
                  <p className="text-[var(--text-secondary)] line-clamp-2">{v.summary}</p>
                </div>
                {v.advisory_url && (
                  <a
                    href={v.advisory_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline shrink-0"
                  >
                    Advisory <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Secret Hygiene & Large Files */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
            Secret Hygiene Scan (Masked)
          </h3>
          {data.secret_findings.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>0 hardcoded secret patterns detected in analyzed source files.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {data.secret_findings.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onOpenFile(s.file_path)}
                  className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs cursor-pointer"
                >
                  <span className="font-mono truncate">
                    {s.file_path}:{s.line} — {s.kind}
                  </span>
                  <span className="font-mono text-[#EF4444] shrink-0">{s.masked_preview}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <FileWarning className="w-4 h-4 text-[#F59E0B]" />
            Large File Complexity Hotspots (&gt;400 lines)
          </h3>
          {data.large_files.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              All analyzed files are under 400 lines.
            </p>
          ) : (
            <div className="space-y-2">
              {data.large_files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => onOpenFile(f.path)}
                  className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] hover:border-[#8B5CF6]/50 border border-transparent text-xs cursor-pointer"
                >
                  <span className="font-mono truncate">{f.path}</span>
                  <span className="text-[var(--text-secondary)] shrink-0">
                    {f.line_count} lines • {f.symbol_count} symbols
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
