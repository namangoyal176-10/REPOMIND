"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileCode,
  Folder,
  FolderOpen,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/services/api";
import type { SourceFileDetail, TreeNode } from "@/types/repomind";

function TreeItem({
  node,
  depth,
  selectedPath,
  filterText,
  onSelectFile,
}: {
  node: TreeNode;
  depth: number;
  selectedPath: string | null;
  filterText: string;
  onSelectFile: (path: string) => void;
}) {
  const [open, setOpen] = useState(depth < 1);

  if (filterText) {
    const q = filterText.toLowerCase();
    if (node.type === "file" && !node.path.toLowerCase().includes(q)) {
      return null;
    }
  }

  if (node.type === "dir") {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full flex items-center gap-1.5 py-1 px-2 rounded-md text-xs hover:bg-[var(--bg-secondary)] text-left cursor-pointer"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
          )}
          {open ? (
            <FolderOpen className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0" />
          ) : (
            <Folder className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0" />
          )}
          <span className="truncate font-medium">{node.name}</span>
        </button>
        {(open || Boolean(filterText)) &&
          node.children?.map((child) => (
            <TreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedPath={selectedPath}
              filterText={filterText}
              onSelectFile={onSelectFile}
            />
          ))}
      </div>
    );
  }

  const isSelected = selectedPath === node.path;
  return (
    <button
      type="button"
      onClick={() => node.analyzed && onSelectFile(node.path)}
      disabled={!node.analyzed}
      title={node.analyzed ? node.path : `${node.path} (not in analyzed snapshot)`}
      className={`w-full flex items-center justify-between gap-2 py-1 px-2 rounded-md text-xs text-left transition-colors ${
        isSelected
          ? "bg-[#8B5CF6]/20 text-[var(--text-primary)] border border-[#8B5CF6]/40"
          : node.analyzed
          ? "hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] cursor-pointer"
          : "text-[var(--text-secondary)] opacity-45 cursor-not-allowed"
      }`}
      style={{ paddingLeft: `${depth * 12 + 22}px` }}
    >
      <span className="flex items-center gap-1.5 truncate">
        <FileCode className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
        <span className="truncate font-mono">{node.name}</span>
      </span>
      {node.analyzed && (
        <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] shrink-0" />
      )}
    </button>
  );
}

export function FileExplorerView({
  analysisId,
  initialFilePath,
}: {
  analysisId: string;
  initialFilePath?: string | null;
}) {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [filterText, setFilterText] = useState("");
  const [selectedPath, setSelectedPath] = useState<string | null>(initialFilePath || null);
  const [fileDetail, setFileDetail] = useState<SourceFileDetail | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);

  useEffect(() => {
    api.getTree(analysisId).then((res) => {
      setTree(res.tree);
      if (!selectedPath) {
        // Find first analyzed file
        const findFirst = (nodes: TreeNode[]): string | null => {
          for (const n of nodes) {
            if (n.type === "file" && n.analyzed) return n.path;
            if (n.children) {
              const found = findFirst(n.children);
              if (found) return found;
            }
          }
          return null;
        };
        const first = findFirst(res.tree);
        if (first) setSelectedPath(first);
      }
    });
  }, [analysisId]);

  useEffect(() => {
    if (initialFilePath) {
      setSelectedPath(initialFilePath);
    }
  }, [initialFilePath]);

  useEffect(() => {
    if (!selectedPath) return;
    setLoadingFile(true);
    setFileError(null);
    setExplanation(null);
    setHighlightLine(null);
    api
      .getFile(analysisId, selectedPath)
      .then((res) => setFileDetail(res))
      .catch((err) => setFileError(err instanceof Error ? err.message : "Failed to load file"))
      .finally(() => setLoadingFile(false));
  }, [analysisId, selectedPath]);

  async function handleExplain(selectedOnly = false) {
    if (!fileDetail) return;
    setExplaining(true);
    try {
      const selText = selectedOnly ? window.getSelection()?.toString() || undefined : undefined;
      const res = await api.explainFile(analysisId, fileDetail.path, selText);
      setExplanation(res.explanation);
    } catch (err) {
      setExplanation(err instanceof Error ? err.message : "Failed to explain code.");
    } finally {
      setExplaining(false);
    }
  }

  function handleCopy() {
    if (!fileDetail) return;
    navigator.clipboard.writeText(fileDetail.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const lines = fileDetail?.content.split("\n") || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-11rem)] min-h-[540px]">
      {/* Left: Directory Tree */}
      <div className="lg:col-span-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col overflow-hidden">
        <div className="p-3 border-b border-[var(--border-color)] space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Files
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)]">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter files..."
              className="w-full bg-transparent text-xs focus:outline-none font-mono"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {tree.map((node) => (
            <TreeItem
              key={node.path}
              node={node}
              depth={0}
              selectedPath={selectedPath}
              filterText={filterText}
              onSelectFile={setSelectedPath}
            />
          ))}
        </div>
      </div>

      {/* Center: Read-Only Code Viewer */}
      <div className="lg:col-span-6 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs truncate">
            {fileDetail ? fileDetail.path : "Select an analyzed file"}
          </div>
          {fileDetail && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-color)] text-xs hover:border-[#8B5CF6] cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-[#22C55E]" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => handleExplain(false)}
                disabled={explaining}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium cursor-pointer"
              >
                {explaining ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                Explain File
              </button>
              <a
                href={fileDetail.github_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-color)] text-xs hover:border-[#22D3EE]"
              >
                <ExternalLink className="w-3 h-3" />
                GitHub
              </a>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto bg-[#07070B] p-3 font-mono text-xs leading-5">
          {loadingFile && (
            <div className="flex items-center gap-2 text-[var(--text-secondary)] p-4">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading source file...
            </div>
          )}
          {fileError && <p className="text-[#EF4444] p-4">{fileError}</p>}
          {!loadingFile && !fileError && fileDetail && (
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, i) => {
                  const lineNum = i + 1;
                  const isHighlighted = highlightLine === lineNum;
                  return (
                    <tr
                      key={lineNum}
                      className={isHighlighted ? "bg-[#8B5CF6]/20" : "hover:bg-white/[0.03]"}
                    >
                      <td className="select-none pr-4 text-right text-[#52525B] w-10 align-top">
                        {lineNum}
                      </td>
                      <td className="whitespace-pre text-[#E4E4E7]">{line || " "}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Right: Symbols & AI Explanation */}
      <div className="lg:col-span-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col overflow-hidden">
        <div className="p-3 border-b border-[var(--border-color)] flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            File Intelligence
          </span>
          {fileDetail?.language && (
            <span className="text-[11px] font-mono text-[#22D3EE]">{fileDetail.language}</span>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {fileDetail && (
            <>
              <div className="text-xs text-[var(--text-secondary)] space-y-1">
                <div>Lines: {fileDetail.line_count}</div>
                <div>Size: {(fileDetail.size_bytes / 1024).toFixed(1)} KB</div>
              </div>

              <div>
                <h3 className="text-xs font-semibold mb-2">
                  Symbols ({fileDetail.symbols.length})
                </h3>
                {fileDetail.symbols.length > 0 ? (
                  <div className="space-y-1 max-h-44 overflow-y-auto">
                    {fileDetail.symbols.map((sym, idx) => (
                      <button
                        key={`${sym.name}-${idx}`}
                        type="button"
                        onClick={() => setHighlightLine(sym.line)}
                        className="w-full flex items-center justify-between px-2 py-1 rounded bg-[var(--bg-secondary)] hover:border-[#8B5CF6] border border-transparent text-xs font-mono text-left cursor-pointer"
                      >
                        <span className="truncate">{sym.name}</span>
                        <span className="text-[10px] text-[#8B5CF6] shrink-0">
                          {sym.kind} L{sym.line}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">No symbols parsed.</p>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold mb-2">
                  Imports ({fileDetail.imports.length})
                </h3>
                {fileDetail.imports.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {fileDetail.imports.slice(0, 20).map((imp) => (
                      <span
                        key={imp}
                        className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-mono"
                      >
                        {imp}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">No imports detected.</p>
                )}
              </div>

              {explanation && (
                <div className="pt-3 border-t border-[var(--border-color)] space-y-2">
                  <div className="text-xs font-semibold text-[#A78BFA] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> AI Explanation
                  </div>
                  <div className="prose prose-invert prose-xs max-w-none text-xs text-[var(--text-secondary)]">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{explanation}</ReactMarkdown>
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
