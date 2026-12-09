"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  ChevronDown,
  Code2,
  Compass,
  FolderTree,
  GitBranch,
  Github,
  Layers,
  Loader2,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
} from "lucide-react";
import { RepoMindLogo } from "@/components/Logo";
import { HeroNetwork } from "@/components/HeroNetwork";
import { useTheme } from "@/components/ThemeProvider";
import { api } from "@/services/api";

const EXAMPLE_REPOS = [
  { label: "tiangolo/fastapi", url: "https://github.com/tiangolo/fastapi" },
  { label: "pallets/flask", url: "https://github.com/pallets/flask" },
  { label: "vercel/swr", url: "https://github.com/vercel/swr" },
  { label: "stdlib-js/stdlib", url: "https://github.com/stdlib-js/stdlib" },
];

const LANGUAGES = [
  "Python",
  "TypeScript",
  "JavaScript",
  "Go",
  "Rust",
  "Java",
  "C / C++",
  "SQL & Shell",
];

const FAQS = [
  {
    q: "Does RepoMind execute any code from analyzed GitHub repositories?",
    a: "Never. All repository files are treated strictly as untrusted data. RepoMind uses static AST parsing (Python stdlib ast) and safe regular-expression analysis for JS/TS without ever running downloaded code.",
  },
  {
    q: "What happens if GEMINI_API_KEY is not configured?",
    a: "RepoMind degrades gracefully. Repository metadata, language charts, the interactive file explorer, React Flow dependency graphs, keyword code search, and GitHub issue discovery all work without any AI key.",
  },
  {
    q: "How does RepoMind handle very large repositories?",
    a: "RepoMind enforces bounded resource limits (up to 300 prioritized source files, 200 KB per file, 10 MB total) and clearly discloses partial coverage in the Overview dashboard.",
  },
  {
    q: "How are AI answers grounded in actual source code?",
    a: "Every AI chat citation is validated against the analyzed file paths and line counts at the exact analyzed commit SHA, with direct GitHub permalink URLs.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [repoUrl, setRepoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewTab, setPreviewTab] = useState<"graph" | "chat" | "issues">("graph");

  async function handleAnalyze(targetUrl?: string) {
    const urlToUse = (targetUrl ?? repoUrl).trim();
    if (!urlToUse) {
      setError("Please enter a public GitHub repository URL (e.g. https://github.com/pallets/flask).");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.analyzeRepository(urlToUse);
      router.push(`/workspace?analysisId=${encodeURIComponent(res.analysis_id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start repository analysis.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] relative overflow-x-hidden">
      {/* Ambient background gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 ambient-grid opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 left-1/4 h-96 w-96 rounded-full bg-[#8B5CF6]/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 right-1/6 h-96 w-96 rounded-full bg-[#22D3EE]/10 blur-[130px]"
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-primary)]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <RepoMindLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[var(--text-secondary)]">
            <a href="#features" className="hover:text-[var(--text-primary)] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">
              How It Works
            </a>
            <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">
              FAQ
            </a>
            <a
              href="https://github.com/namangoyal176-10/REPOMIND"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors"
            >
              Launch Workspace
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-xs font-medium text-[#A78BFA]">
                <Sparkles className="w-3.5 h-3.5" />
                AI-Powered GitHub Repository Intelligence
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
                Understand Any Codebase.{" "}
                <span className="bg-gradient-to-r from-[#8B5CF6] via-[#A78BFA] to-[#22D3EE] bg-clip-text text-transparent">
                  Contribute With Confidence.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                Explore unfamiliar GitHub repositories, visualize real AST dependency graphs,
                search code semantically, and discover beginner-friendly open-source issues with
                source-grounded AI guidance.
              </p>

              {/* Repository URL Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAnalyze();
                }}
                className="space-y-3"
              >
                <div className="flex flex-col sm:flex-row gap-3 p-2 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] focus-within:border-[#8B5CF6] transition-colors shadow-lg">
                  <div className="flex items-center gap-2.5 pl-3 flex-1">
                    <Github className="w-5 h-5 text-[var(--text-secondary)] shrink-0" />
                    <input
                      type="url"
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="https://github.com/owner/repository"
                      aria-label="GitHub repository URL"
                      className="w-full bg-transparent text-sm sm:text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:opacity-95 disabled:opacity-60 text-white font-medium text-sm sm:text-base transition-all shrink-0 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        Analyze Repository
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                {error && (
                  <p role="alert" className="text-sm text-[#EF4444] px-2">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[var(--text-secondary)]">
                  <span>Try an example:</span>
                  {EXAMPLE_REPOS.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => {
                        setRepoUrl(ex.url);
                        handleAnalyze(ex.url);
                      }}
                      className="px-2.5 py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[#8B5CF6] text-[var(--text-primary)] font-mono transition-colors cursor-pointer"
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            <div className="lg:col-span-5">
              <HeroNetwork />
            </div>
          </div>
        </section>

        {/* Interactive Product Preview */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] overflow-hidden shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-card)]">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#EF4444]/80" />
                <span className="h-3 w-3 rounded-full bg-[#F59E0B]/80" />
                <span className="h-3 w-3 rounded-full bg-[#22C55E]/80" />
                <span className="ml-2 text-xs font-mono text-[var(--text-secondary)]">
                  repomind.workspace / interactive-preview
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {(
                  [
                    { id: "graph", label: "Architecture Graph" },
                    { id: "chat", label: "RAG Assistant" },
                    { id: "issues", label: "GSoC & Issues" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                      previewTab === tab.id
                        ? "bg-[#8B5CF6] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 sm:p-8 grid md:grid-cols-3 gap-6 items-center">
              <div className="md:col-span-2 space-y-3">
                {previewTab === "graph" && (
                  <>
                    <h3 className="text-xl font-semibold">
                      Interactive React Flow Dependency Graph
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      Trace internal module imports, external packages, and entry points parsed
                      directly from Python AST and TypeScript/JavaScript source files. Filter by
                      directory, inspect node connections, and jump straight to source code.
                    </p>
                  </>
                )}
                {previewTab === "chat" && (
                  <>
                    <h3 className="text-xl font-semibold">
                      Source-Backed AI Repository Assistant
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      Ask architectural questions and receive answers grounded in retrieved code
                      chunks with verified file-path + line-range citations linked to the exact
                      analyzed commit SHA.
                    </p>
                  </>
                )}
                {previewTab === "issues" && (
                  <>
                    <h3 className="text-xl font-semibold">
                      Open-Source & GSoC Contribution Mentor
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      Discover genuine open GitHub issues (excluding PRs), filter for{" "}
                      <code className="text-[#22D3EE]">good first issue</code> and unassigned
                      tasks, and generate AI-assisted implementation guidance plus a personal
                      learning roadmap.
                    </p>
                  </>
                )}
              </div>
              <div className="flex justify-end">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 text-[#22D3EE] hover:bg-[#22D3EE]/20 text-sm font-medium transition-colors"
                >
                  Open Live Workspace
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Bento Grid */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <h2 className="text-3xl sm:text-4xl font-bold">
              Built for Deep Codebase Comprehension
            </h2>
            <p className="text-[var(--text-secondary)]">
              Every insight is derived from real GitHub metadata, static AST parsing, and bounded
              retrieval—never fabricated metrics.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                icon: Layers,
                title: "Repository Overview & Analytics",
                desc: "Verified stars, forks, license, language distribution charts, detected frameworks, and explicit partial-coverage reporting.",
                accent: "#8B5CF6",
              },
              {
                icon: FolderTree,
                title: "Split-Panel File Explorer",
                desc: "Browse directory trees, inspect syntax-highlighted code with line numbers, view parsed functions/classes, and explain files with AI.",
                accent: "#22D3EE",
              },
              {
                icon: GitBranch,
                title: "Architecture & Dependency Graph",
                desc: "Interactive React Flow canvas distinguishing internal resolved imports, external libraries, and entry points.",
                accent: "#22C55E",
              },
              {
                icon: Bot,
                title: "RAG AI Repository Assistant",
                desc: "Gemini-powered Q&A with vector embeddings (pgvector / SQLite fallback), prompt-injection guards, and validated citations.",
                accent: "#8B5CF6",
              },
              {
                icon: Search,
                title: "Semantic & Keyword Code Search",
                desc: "Search natural-language concepts or exact symbols with language and directory filters, clearly labeled by search mode.",
                accent: "#22D3EE",
              },
              {
                icon: Compass,
                title: "Contribution Assistant & Roadmap",
                desc: "Real open GitHub issues, beginner-friendly filters, AI implementation guidance, and exportable Markdown learning checklists.",
                accent: "#F59E0B",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 hover:border-[#8B5CF6]/50 transition-colors space-y-3"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${feat.accent}1A`, color: feat.accent }}
                >
                  <feat.icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold">{feat.title}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-8 sm:p-10">
            <h2 className="text-2xl sm:text-3xl font-bold mb-8">How RepoMind Works</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: "01",
                  title: "Validate & Fetch",
                  desc: "Strict HTTPS GitHub URL validation, metadata retrieval, and commit-SHA tree caching.",
                },
                {
                  step: "02",
                  title: "Filter & Parse",
                  desc: "Exclude secrets/binaries/node_modules; extract symbols and imports with Python AST & JS/TS parsers.",
                },
                {
                  step: "03",
                  title: "Chunk & Embed",
                  desc: "Split code into line-bounded chunks and generate Gemini vector embeddings for semantic retrieval.",
                },
                {
                  step: "04",
                  title: "Explore & Contribute",
                  desc: "Inspect graphs, ask grounded questions, and follow a tailored contribution roadmap.",
                },
              ].map((item) => (
                <div key={item.step} className="space-y-2">
                  <span className="font-mono text-xs text-[#22D3EE]">{item.step}</span>
                  <h3 className="font-semibold text-lg">{item.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Supported Languages & Security */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 space-y-4">
            <div className="flex items-center gap-2 text-[#22D3EE] text-sm font-medium">
              <Code2 className="w-4 h-4" />
              Supported Languages
            </div>
            <h3 className="text-2xl font-bold">Multi-Language Static Analysis</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Deep AST and import graph resolution for Python, TypeScript, and JavaScript, plus
              file exploration and search across Go, Rust, Java, C/C++, SQL, and configs.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {LANGUAGES.map((lang) => (
                <span
                  key={lang}
                  className="px-3 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-mono"
                >
                  {lang}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-7 space-y-4">
            <div className="flex items-center gap-2 text-[#22C55E] text-sm font-medium">
              <ShieldCheck className="w-4 h-4" />
              Security by Design
            </div>
            <h3 className="text-2xl font-bold">Untrusted Code Isolation</h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li className="flex items-start gap-2">
                <Terminal className="w-4 h-4 text-[#8B5CF6] mt-0.5 shrink-0" />
                Zero arbitrary code execution — static parsing only.
              </li>
              <li className="flex items-start gap-2">
                <Terminal className="w-4 h-4 text-[#8B5CF6] mt-0.5 shrink-0" />
                Automatic exclusion of <code>.env</code>, <code>.pem</code>, <code>.key</code>, and lockfiles.
              </li>
              <li className="flex items-start gap-2">
                <Terminal className="w-4 h-4 text-[#8B5CF6] mt-0.5 shrink-0" />
                Strict SSRF host validation & path-traversal sanitization.
              </li>
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 pb-20">
          <h2 className="text-3xl font-bold text-center mb-8">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left font-medium cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-secondary)] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[var(--text-secondary)] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-24">
          <div className="rounded-3xl border border-[#8B5CF6]/40 bg-gradient-to-br from-[#8B5CF6]/15 via-[var(--bg-card)] to-[#22D3EE]/10 p-10 text-center space-y-5">
            <h2 className="text-3xl sm:text-4xl font-bold">
              Ready to Explore Your Next Open-Source Project?
            </h2>
            <p className="text-[var(--text-secondary)] max-w-xl mx-auto">
              Launch the RepoMind workspace to analyze any public GitHub repository in seconds.
            </p>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium transition-colors"
            >
              Launch Workspace
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-color)] bg-[var(--bg-secondary)] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[var(--text-secondary)]">
          <div className="flex items-center gap-3">
            <RepoMindLogo size={26} />
            <span>Built by Naman Goyal</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/namangoyal176-10/REPOMIND"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              Repository
            </a>
            <a
              href="https://github.com/namangoyal176-10"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/naman-goyal-a58b20380/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
