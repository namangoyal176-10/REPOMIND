"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Check, Copy, Maximize2, Minimize2, Search } from "lucide-react";
import { api } from "@/services/api";
import type { GraphEdgeData, GraphNodeData } from "@/types/repomind";

const NODE_COLORS: Record<string, string> = {
  entry: "#22D3EE",
  file: "#8B5CF6",
  external: "#22C55E",
  unresolved: "#F59E0B",
};

export function ArchitectureView({
  analysisId,
  onOpenFile,
}: {
  analysisId: string;
  onOpenFile: (path: string) => void;
}) {
  const [rawNodes, setRawNodes] = useState<GraphNodeData[]>([]);
  const [rawEdges, setRawEdges] = useState<GraphEdgeData[]>([]);
  const [showExternal, setShowExternal] = useState(false);
  const [dirFilter, setDirFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [copiedMermaid, setCopiedMermaid] = useState(false);

  function handleCopyMermaid() {
    const internalEdges = rawEdges.filter((e) => e.edge_type === "internal").slice(0, 60);
    const sanitizeId = (id: string) =>
      "n_" + id.replace(/[^a-zA-Z0-9_]/g, "_").slice(-40);
    const lines = ["flowchart LR"];
    const declared = new Set<string>();
    for (const e of internalEdges) {
      const sId = sanitizeId(e.source);
      const tId = sanitizeId(e.target);
      if (!declared.has(sId)) {
        lines.push(`  ${sId}["${e.source.replace(/"/g, "'")}"]`);
        declared.add(sId);
      }
      if (!declared.has(tId)) {
        lines.push(`  ${tId}["${e.target.replace(/"/g, "'")}"]`);
        declared.add(tId);
      }
      lines.push(`  ${sId} --> ${tId}`);
    }
    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedMermaid(true);
    setTimeout(() => setCopiedMermaid(false), 1800);
  }

  useEffect(() => {
    api.getGraph(analysisId).then((res) => {
      setRawNodes(res.nodes);
      setRawEdges(res.edges);
    });
  }, [analysisId]);

  const directories = useMemo(() => {
    const dirs = new Set<string>();
    rawNodes.forEach((n) => {
      if (n.node_type === "file") dirs.add(n.directory);
    });
    return ["all", ...Array.from(dirs).sort()];
  }, [rawNodes]);

  const { flowNodes, flowEdges } = useMemo(() => {
    const filtered = rawNodes
      .filter((n) => (showExternal ? true : n.node_type === "file"))
      .filter((n) => (dirFilter === "all" || n.node_type !== "file" ? true : n.directory === dirFilter))
      .filter((n) =>
        searchQuery ? n.id.toLowerCase().includes(searchQuery.toLowerCase()) : true
      )
      .slice(0, 90);

    const visibleIds = new Set(filtered.map((n) => n.id));
    const cols = Math.max(3, Math.ceil(Math.sqrt(filtered.length)));

    const nodes: Node[] = filtered.map((n, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const color = n.is_entry_point
        ? NODE_COLORS.entry
        : NODE_COLORS[n.node_type] || NODE_COLORS.file;

      return {
        id: n.id,
        position: { x: col * 230, y: row * 110 },
        data: { label: n.label },
        style: {
          background: "#15151F",
          color: "#F5F5F7",
          border: `1.5px solid ${color}`,
          borderRadius: "10px",
          padding: "8px 12px",
          fontSize: "12px",
          fontFamily: "var(--font-jetbrains-mono), monospace",
          width: 190,
        },
      };
    });

    const edges: Edge[] = rawEdges
      .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
      .map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        animated: e.edge_type === "internal",
        style: {
          stroke:
            e.edge_type === "internal"
              ? "#8B5CF6"
              : e.edge_type === "external"
              ? "#22C55E"
              : "#F59E0B",
          strokeWidth: 1.5,
        },
      }));

    return { flowNodes: nodes, flowEdges: edges };
  }, [rawNodes, rawEdges, showExternal, dirFilter, searchQuery]);

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return rawEdges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [selectedNode, rawEdges]);

  return (
    <div
      className={`${
        fullscreen ? "fixed inset-4 z-50" : "h-[calc(100vh-11rem)] min-h-[540px]"
      } rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col overflow-hidden`}
    >
      {/* Toolbar */}
      <div className="p-3 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)]">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search nodes..."
              className="bg-transparent text-xs focus:outline-none font-mono w-36"
            />
          </div>

          <select
            value={dirFilter}
            onChange={(e) => setDirFilter(e.target.value)}
            aria-label="Filter by directory"
            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-xs font-mono"
          >
            {directories.map((d) => (
              <option key={d} value={d}>
                {d === "all" ? "All directories" : d}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={showExternal}
              onChange={(e) => setShowExternal(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            Show external packages
          </label>
        </div>

        <div className="flex items-center gap-3 text-[11px]">
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE]" /> Entry
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6]" /> Module
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" /> External
          </span>
          <button
            type="button"
            onClick={handleCopyMermaid}
            title="Copy Mermaid flowchart of internal module dependencies"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-color)] hover:border-[#8B5CF6] text-xs cursor-pointer"
          >
            {copiedMermaid ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Mermaid</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label="Toggle fullscreen"
            className="p-1.5 rounded-lg border border-[var(--border-color)] hover:border-[#8B5CF6] cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Canvas + Details */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <div className={selectedNode ? "lg:col-span-9 h-full" : "lg:col-span-12 h-full"}>
          {flowNodes.length > 0 ? (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              onNodeClick={(_, node) => {
                const found = rawNodes.find((r) => r.id === node.id) || null;
                setSelectedNode(found);
              }}
            >
              <Background color="#272735" gap={20} />
              <Controls />
              <MiniMap
                nodeColor="#8B5CF6"
                maskColor="rgba(7, 7, 11, 0.7)"
                style={{ backgroundColor: "#101018" }}
              />
            </ReactFlow>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-[var(--text-secondary)]">
              No dependency nodes match the current filter.
            </div>
          )}
        </div>

        {selectedNode && (
          <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-[var(--border-color)] bg-[var(--bg-secondary)] p-4 overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase text-[#22D3EE] font-mono">
                  {selectedNode.is_entry_point ? "Entry Point" : selectedNode.node_type}
                </div>
                <h3 className="font-mono text-sm font-semibold break-all mt-0.5">
                  {selectedNode.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Close
              </button>
            </div>

            {selectedNode.node_type === "file" && (
              <button
                type="button"
                onClick={() => onOpenFile(selectedNode.id)}
                className="w-full py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium cursor-pointer"
              >
                Open in File Explorer
              </button>
            )}

            <div>
              <h4 className="text-xs font-semibold mb-2">
                Connected Edges ({connectedEdges.length})
              </h4>
              <div className="space-y-1.5">
                {connectedEdges.map((e) => (
                  <div
                    key={e.id}
                    className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-[11px] font-mono break-all"
                  >
                    <span className="text-[#8B5CF6]">{e.edge_type}</span>:{" "}
                    {e.source === selectedNode.id ? `→ ${e.target}` : `← ${e.source}`}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
