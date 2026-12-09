<div align="center">

# RepoMind

**Understand Any Codebase. Contribute With Confidence.**

An AI-powered GitHub repository intelligence and open-source contribution assistant built with **Next.js 15**, **FastAPI**, **React Flow**, **Recharts**, **SQLAlchemy**, and **Google Gemini**.

[![Repository](https://img.shields.io/badge/GitHub-namangoyal176--10%2FREPOMIND-8B5CF6?style=flat-square&logo=github)](https://github.com/namangoyal176-10/REPOMIND)
[![Stack](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20TypeScript-22D3EE?style=flat-square)](frontend/)
[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.11-22C55E?style=flat-square)](backend/)

</div>

---

## Problem Statement

Developers, CS students, and Google Summer of Code aspirants often struggle to understand unfamiliar GitHub repositories—locating entry points, tracing module dependencies, searching code semantically, and finding beginner-friendly open-source issues.

**RepoMind** transforms any public GitHub repository URL into an interactive intelligence workspace backed by real GitHub REST API data, static AST/import analysis, and optional Google Gemini Retrieval-Augmented Generation (RAG).

---

## Core Features

- **12-Stage GitHub Repository Analyzer**: Validates `https://github.com/<owner>/<repo>` URLs, fetches metadata, branch commit SHA, recursive file trees, and caches analyses by `(repository_id, commit_sha)`.
- **Repository Overview Dashboard**: Real GitHub metrics (stars, forks, open issues, license, commit SHA), Recharts language distribution & directory breakdowns, detected frameworks/dependencies, explicit partial-coverage disclosure, and Markdown report export.
- **Interactive File Explorer**: 3-panel split view with directory tree filtering, line-numbered read-only code viewer, parsed symbols (functions/classes), imports, GitHub permalinks, and AI file explanations.
- **Interactive Architecture Visualizer**: React Flow dependency graph distinguishing entry points, internal resolved modules, external packages, and unresolved imports with directory filters, search, minimap, and fullscreen mode.
- **Source-Backed AI Assistant (RAG)**: Gemini-powered repository Q&A using line-bounded overlapping code chunks, vector embeddings (`text-embedding-004`) with keyword fallback, prompt-injection delimiters, and snapshot-validated `[file:start-end]` citations.
- **Semantic & Keyword Code Search**: Natural-language or exact-symbol search with language and directory filters, clearly labeled by search mode (`semantic` vs `keyword`).
- **Open-Source & GSoC Contribution Assistant**: Genuine open GitHub issues (PRs excluded), beginner-friendly/unassigned/documentation/bug/enhancement filters, and AI-assisted implementation guidance.
- **Personalized Contribution Roadmap**: Interactive onboarding checklist with persisted progress and Markdown export, distinguishing `verified_docs` from `ai_recommended` steps.
- **Graceful Degradation**: Works out of the box with SQLite and without `GEMINI_API_KEY`—all non-AI features remain fully functional.

---

## System Architecture

```mermaid
flowchart LR
  User["Developer Browser"] --> FE["Next.js 15 Frontend (React Flow, Recharts, Tailwind)"]
  FE -->|"REST JSON /api/v1/*"| API["FastAPI Backend"]
  API -->|"REST API v3"| GH["GitHub Public API"]
  API -->|"Static AST & Regex"| Parser["Code Parser & Dependency Graph"]
  API -->|"RAG & Embeddings"| RAG["Google Gemini (google-genai)"]
  API -->|"SQLAlchemy 2.x"| DB["PostgreSQL + pgvector / SQLite"]
```

---

## Local Setup

### 1. Environment Variables
Copy `.env.example` to `backend/.env` (and `frontend/.env.local` if customizing `NEXT_PUBLIC_API_URL`):

```bash
cp .env.example backend/.env
```

Key variables:
- `GITHUB_TOKEN` *(optional)*: Increases GitHub API rate limit from 60 to 5,000 req/hr ([Create Token](https://github.com/settings/tokens)).
- `GEMINI_API_KEY` *(optional for core MVP; required for AI features)*: Enables RAG chat, code explanations, embeddings, and AI roadmaps ([Get API Key](https://aistudio.google.com/apikey)).
- `DATABASE_URL`: Defaults to `sqlite:///./repomind.db`. Supports PostgreSQL + `pgvector` (e.g., Supabase).

### 2. Run Backend
```bash
cd backend
python3.11 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### 4. Docker Compose (PostgreSQL + pgvector)
```bash
docker compose up --build
```

---

## Automated Testing

```bash
# Backend (Pytest + Ruff)
cd backend
.venv/bin/pytest -v
.venv/bin/ruff check app tests

# Frontend (TypeScript + Vitest + Production Build)
cd frontend
npm run typecheck
npm test
npm run build
```

---

## Security Considerations

- **No Untrusted Code Execution**: Repository code is never executed; Python uses `ast.parse` and JS/TS uses regex import scanning.
- **SSRF & Path Traversal Protection**: Strict `https://github.com/<owner>/<repo>` validation and POSIX path normalization.
- **Secret & Binary Exclusion**: `.env`, `.pem`, `.key`, `id_rsa`, `node_modules/`, `vendor/`, and binary assets are excluded prior to download.
- **Prompt Injection Defense**: Untrusted repository text is isolated inside explicit delimiters with system instructions to ignore embedded directives.

See [docs/security.md](docs/security.md) and [docs/architecture.md](docs/architecture.md) for full details.

---

## Developer

**Naman Goyal**  
- GitHub: [namangoyal176-10](https://github.com/namangoyal176-10)  
- LinkedIn: [Naman Goyal](https://www.linkedin.com/in/naman-goyal-a58b20380/)  
- Official Repository: [namangoyal176-10/REPOMIND](https://github.com/namangoyal176-10/REPOMIND)
