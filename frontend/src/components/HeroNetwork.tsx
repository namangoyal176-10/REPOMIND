"use client";

import React, { useState } from "react";

const NODES = [
  { id: "entry", label: "app/main.py", x: 160, y: 60, color: "#22D3EE", group: "Entry" },
  { id: "routes", label: "api/routes.py", x: 75, y: 155, color: "#8B5CF6", group: "API" },
  { id: "analyzer", label: "analysis_service.py", x: 245, y: 155, color: "#8B5CF6", group: "Engine" },
  { id: "parser", label: "code_parser.py", x: 110, y: 255, color: "#22C55E", group: "AST" },
  { id: "rag", label: "gemini_provider.py", x: 265, y: 255, color: "#22D3EE", group: "RAG" },
];

const EDGES = [
  ["entry", "routes"],
  ["entry", "analyzer"],
  ["routes", "analyzer"],
  ["analyzer", "parser"],
  ["analyzer", "rag"],
  ["routes", "rag"],
];

export function HeroNetwork() {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <div className="relative w-full max-w-[380px] mx-auto rounded-2xl glass-panel p-4 shadow-2xl">
      <div className="flex items-center justify-between mb-2 text-xs text-[var(--text-secondary)]">
        <span className="font-mono flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
          dependency-graph.preview
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#8B5CF6]/15 text-[#8B5CF6] font-medium">
          Interactive
        </span>
      </div>

      <svg viewBox="0 0 340 310" className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="edge-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {EDGES.map(([srcId, tgtId]) => {
          const src = NODES.find((n) => n.id === srcId)!;
          const tgt = NODES.find((n) => n.id === tgtId)!;
          const active = !hovered || hovered === srcId || hovered === tgtId;
          return (
            <line
              key={`${srcId}-${tgtId}`}
              x1={src.x}
              y1={src.y}
              x2={tgt.x}
              y2={tgt.y}
              stroke="url(#edge-grad)"
              strokeWidth={active ? 2 : 1}
              strokeDasharray="4 4"
              opacity={active ? 0.9 : 0.2}
              className="transition-opacity duration-200"
            />
          );
        })}

        {NODES.map((node) => {
          const active = !hovered || hovered === node.id;
          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onMouseEnter={() => setHovered(node.id)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
              opacity={active ? 1 : 0.35}
            >
              <circle
                r="22"
                fill={node.color}
                fillOpacity="0.14"
                stroke={node.color}
                strokeWidth="1.5"
              />
              <circle r="5" fill={node.color} />
              <rect
                x="-62"
                y="26"
                width="124"
                height="22"
                rx="6"
                fill="#101018"
                stroke="#272735"
              />
              <text
                x="0"
                y="40"
                textAnchor="middle"
                fill="#F5F5F7"
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 pt-2 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
        <span>AST + Import Resolution</span>
        <span className="font-mono text-[#22D3EE]">Hover nodes to trace</span>
      </div>
    </div>
  );
}
