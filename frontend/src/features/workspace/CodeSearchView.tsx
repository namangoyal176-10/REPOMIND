"use client";

import React, { useState } from "react";
import { ExternalLink, FileCode2, Loader2, Search } from "lucide-react";
import { api } from "@/services/api";
import type { SearchResultItem } from "@/types/repomind";

const SAMPLE_QUERIES = [
  "authentication",
  "database connection",
  "API routes",
  "error handling",
  "configuration",
];

export function CodeSearchView({
  analysisId,
  languages,
  onOpenFile,
}: {
  analysisId: string;
  languages: string[];
  onOpenFile: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"auto" | "keyword" | "semantic">("auto");
  const [language, setLanguage] = useState("");
  const [directory, setDirectory] = useState("");
  const [loading, setLoading] = useState(false);
  const [modeUsed, setModeUsed] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searched, setSearched] = useState(false);

  async function runSearch(qOverride?: string) {
    const q = (qOverride ?? query).trim();
    if (!q) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await api.search(
        analysisId,
        q,
        mode,
        language || undefined,
        directory || undefined
      );
      setResults(res.results);
      setModeUsed(res.mode_used);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] focus-within:border-[#8B5CF6]">
            <Search className="w-4 h-4 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code semantically or by keyword (e.g. Find authentication logic)..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "auto" | "keyword" | "semantic")}
            aria-label="Search mode"
            className="px-3 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-mono"
          >
            <option value="auto">Auto (Semantic → Keyword)</option>
            <option value="keyword">Keyword Only</option>
            <option value="semantic">Semantic Vector</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Search"}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Filter by language"
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] font-mono"
          >
            <option value="">All languages</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={directory}
            onChange={(e) => setDirectory(e.target.value)}
            placeholder="Directory prefix (e.g. src/)"
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] font-mono w-48"
          />

          <div className="flex flex-wrap items-center gap-1.5 text-[var(--text-secondary)]">
            <span>Examples:</span>
            {SAMPLE_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => {
                  setQuery(sq);
                  runSearch(sq);
                }}
                className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#22D3EE] cursor-pointer"
              >
                {sq}
              </button>
            ))}
          </div>
        </div>
      </div>

      {modeUsed && (
        <div className="text-xs text-[var(--text-secondary)] flex items-center justify-between px-1">
          <span>
            Showing {results.length} results using{" "}
            <strong className="text-[#22D3EE] font-mono">{modeUsed}</strong> search
          </span>
        </div>
      )}

      <div className="space-y-3">
        {searched && !loading && results.length === 0 && (
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-secondary)]">
            No matching code chunks found. Try broader keywords or clear filters.
          </div>
        )}

        {results.map((r, i) => (
          <div
            key={`${r.file_path}-${r.start_line}-${i}`}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] overflow-hidden"
          >
            <div className="px-4 py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs">
                <FileCode2 className="w-3.5 h-3.5 text-[#22D3EE]" />
                <button
                  type="button"
                  onClick={() => onOpenFile(r.file_path)}
                  className="text-[var(--text-primary)] hover:text-[#8B5CF6] hover:underline cursor-pointer"
                >
                  {r.file_path}
                </button>
                <span className="text-[var(--text-secondary)]">
                  L{r.start_line}–L{r.end_line}
                </span>
                {r.symbol_name && (
                  <span className="px-2 py-0.5 rounded bg-[#8B5CF6]/15 text-[#A78BFA]">
                    {r.symbol_name}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded border border-[var(--border-color)] font-mono">
                  {r.match_type}
                </span>
                <a
                  href={r.github_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline"
                >
                  GitHub <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
            <pre className="p-4 text-xs font-mono overflow-x-auto bg-[#07070B] text-[#E4E4E7] max-h-52">
              {r.snippet}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
