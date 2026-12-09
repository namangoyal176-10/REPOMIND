# RepoMind — Development Tasks

Track verified implementation progress across all phases. Never mark a task complete until it is implemented and verified.

## Phase 1 — Project Foundation
- [x] Inspect workspace, installed tools, and verify official GitHub remote (`namangoyal176-10/REPOMIND`)
- [x] Create `.gitignore`, `.env.example`, `TASKS.md`, and `AGENTS.md`
- [x] Initialize FastAPI backend (`backend/`) with virtual environment and dependencies
- [x] Initialize Next.js 15 + TypeScript + Tailwind CSS frontend (`frontend/`)
- [x] Configure RepoMind design system (dark-first palette, Space Grotesk / Inter / JetBrains Mono, light/dark theme)
- [x] Build cinematic landing page with interactive hero, bento grid, and example repositories
- [x] Build application workspace layout (collapsible sidebar, top bar, Cmd/Ctrl+K command palette)

## Phase 2 — Core GitHub Integration
- [x] Strict GitHub URL validation & SSRF protection
- [x] GitHub REST API client (metadata, branches/commit SHA, recursive tree, file content, rate-limit handling, caching)
- [x] Repository analysis pipeline with resource limits and secret-file exclusion
- [x] Repository Overview Dashboard with Recharts visualizations (languages, directories, coverage)
- [x] Interactive File Explorer (split-panel tree, line-numbered viewer, copy/GitHub links, symbols)

## Phase 3 — Code Intelligence
- [x] Python AST parser (functions, classes, imports) & JS/TS import/symbol parser
- [x] Dependency graph builder (resolved internal, external, unresolved imports)
- [x] Interactive Architecture Visualizer with React Flow (zoom/pan/drag, filters, node details, minimap, fullscreen)
- [x] Keyword code search with directory/language filters

## Phase 4 — Artificial Intelligence & RAG
- [x] Configurable Gemini AI provider with graceful fallback when `GEMINI_API_KEY` is missing
- [x] Source-code chunking preserving file paths and line ranges
- [x] Vector embeddings & similarity search (pgvector + local cosine/SQLite fallback)
- [x] File & selected-code AI explanations
- [x] Repository-aware AI assistant chat with validated source citations
- [x] Semantic code search mode

## Phase 5 — Open-Source & GSoC Contribution Assistant
- [x] Retrieve genuine open GitHub issues (excluding PRs) with beginner/unassigned/doc/bug/enhancement filters
- [x] AI-assisted issue contribution guidance (clearly separated from verified GitHub facts)
- [x] Personalized Contribution Roadmap generator with interactive checklist & Markdown export
- [x] Saved analyses & history management

## Phase 6 — Testing, Verification & Security
- [x] Backend Pytest suite (17/17 passing)
- [x] Frontend Vitest suite (3/3 passing), TypeScript typecheck, and Next.js production build
- [x] Live end-to-end API verification against `https://github.com/pallets/itsdangerous`
- [ ] Browser DevTools visual verification & screenshots (blocked by macOS TCC `EPERM` on `Chrome/DevToolsActivePort` — requires user permission grant)

## Phase 7 — Production Preparation & Documentation
- [x] Complete `docs/` (`architecture.md`, `database-schema.md`, `api.md`, `security.md`, `rag-pipeline.md`, `deployment.md`, `interview-preparation.md`)
- [x] Create `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`
- [x] Create `.github/workflows/ci.yml`
- [x] Complete `README.md`
- [ ] Commit & push verified source code to `origin/main`
