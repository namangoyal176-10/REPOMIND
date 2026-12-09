# Interview Preparation Guide — RepoMind (Naman Goyal)

This guide helps you explain every part of RepoMind clearly and confidently in software engineering and AI engineering interviews.

## 1. Elevator Pitch
"I built **RepoMind**, a full-stack AI developer intelligence platform that takes any public GitHub repository URL and turns it into an interactive workspace with AST-parsed dependency graphs, a source-backed RAG AI assistant with line-level citation validation, semantic/keyword code search, and a GSoC/open-source contribution assistant."

## 2. Step-by-Step Walkthrough of One Request
1. **Frontend (`frontend/src/app/page.tsx`)**: User submits `https://github.com/pallets/itsdangerous`. `api.analyzeRepository()` sends `POST /api/v1/repositories/analyze`.
2. **Validation (`backend/app/core/security.py`)**: `parse_and_validate_github_url()` enforces `https://github.com/<owner>/<repo>` to prevent SSRF.
3. **Cache Check (`backend/app/services/analysis_service.py`)**: `start_or_get_analysis()` fetches repo metadata and the HEAD `commit_sha` from GitHub. If `(repository_id, commit_sha)` already exists as `completed`, it returns immediately.
4. **Background Pipeline (`run_analysis_pipeline`)**: Fetches the recursive file tree, excludes `.env`/`.pem`/`node_modules`/binaries, downloads up to 300 prioritized source files concurrently with `asyncio.Semaphore(10)`, parses Python AST & JS/TS imports (`code_parser.py`), builds dependency nodes/edges, chunks files (`chunker.py`), optionally generates Gemini embeddings (`gemini_provider.py`), and persists everything in SQLAlchemy.
5. **Workspace (`frontend/src/app/workspace/page.tsx`)**: Polls `/status` until `completed`, then renders Overview (Recharts), File Explorer, Architecture Graph (React Flow), AI Assistant, Code Search, Open Issues, and Contribution Roadmap.

## 3. 30 Technical Interview Questions & Answers

1. **Why did you build RepoMind?** To reduce the onboarding friction developers and GSoC contributors face when jumping into unfamiliar open-source repositories.
2. **How do frontend and backend communicate?** Via typed REST JSON endpoints under `/api/v1/*` defined in `backend/app/api/routes.py` and consumed by `frontend/src/services/api.ts`.
3. **Why FastAPI + Next.js?** FastAPI gives async HTTPX concurrency, Pydantic v2 validation, and Python AST/AI ecosystem access; Next.js App Router gives fast React UI, TypeScript safety, and SSR.
4. **How do you prevent SSRF when users submit arbitrary URLs?** `parse_and_validate_github_url` requires `https`, exact `github.com` host, no credentials, valid owner/repo regexes, and HTTPX sets `follow_redirects=False`.
5. **How do you prevent path traversal?** `sanitize_repo_path` rejects null bytes, leading slashes, and `..` after `posixpath.normpath`.
6. **Do you ever execute analyzed repository code?** Never. Python is parsed with `ast.parse` (syntax tree only), and JS/TS uses regex extraction.
7. **How do you prevent secrets from leaking to the LLM?** `is_excluded_path` blocks `.env`, `.pem`, `.key`, `id_rsa`, `credentials.json`, and lockfiles before files are even downloaded.
8. **How do you defend against prompt injection in READMEs or code?** Untrusted repository text is wrapped in `BEGIN UNTRUSTED ...` delimiters with explicit system instructions to ignore directives inside repository content.
9. **How do you prevent AI citation hallucinations?** `validate_citations()` parses `[path:start-end]` references, checks that `path` exists in the analyzed `SourceFile` snapshot, and clamps line numbers to `line_count`.
10. **What is RAG and how does RepoMind implement it?** Retrieval-Augmented Generation: files are split into 80-line overlapping chunks (`chunk_source_file`), embedded with Gemini `text-embedding-004`, ranked by cosine similarity at query time, and injected into Gemini `gemini-2.5-flash` as bounded context.
11. **What happens if `GEMINI_API_KEY` is missing?** All non-AI features (GitHub metadata, charts, file explorer, dependency graph, keyword search, open issues, deterministic roadmap) still work; AI endpoints return `ai_enabled: false` with a clear configuration message.
12. **How do you handle GitHub API rate limits?** Optional `GITHUB_TOKEN` increases limits from 60 to 5,000 req/hr, responses are cached by `(repository_id, commit_sha)`, and HTTP 403 `X-RateLimit-Remaining: 0` surfaces a clear 429 message.
13. **How are large repositories handled?** Bounded limits (`MAX_SOURCE_FILES=300`, `MAX_FILE_SIZE_BYTES=200KB`, `MAX_TOTAL_SOURCE_BYTES=10MB`) with prioritization for READMEs, manifests, entry points, and shallow files, plus an `is_partial` coverage banner.
14. **How does dependency graph resolution work?** `build_dependency_graph` resolves relative (`./`, `../`) and `@/` JS/TS imports and Python module/relative imports against analyzed paths, separating internal, external (`ext:`), and unresolved edges.
15. **Why support both PostgreSQL+pgvector and SQLite?** SQLite enables zero-config local development; PostgreSQL+pgvector provides production scalability.
16. **How do you exclude Pull Requests from GitHub Issues?** GitHub's `/issues` endpoint returns PRs with a `pull_request` key; `GitHubClient.get_open_issues` filters out any item containing `"pull_request"`.
17. **How does the File Explorer protect against XSS?** Code is rendered inside React JSX `<td>` text nodes and `react-markdown` without `dangerouslySetInnerHTML`.
18. **How is background processing handled?** FastAPI `BackgroundTasks` runs `run_analysis_pipeline` while the frontend polls `/status` every 1.4s.
19. **How would you scale this to 10,000 concurrent users?** Move `run_analysis_pipeline` to Celery/BullMQ + Redis workers, use pgvector HNSW indexes in Postgres, add user auth/session isolation, and cache GitHub tree responses in Redis.
20. **What are the current limitations of static parsing?** Dynamic imports, runtime reflection, and custom bundler aliases aren't resolved statically; repos >300 files are partially analyzed.
21. **Why use `asyncio.Semaphore(10)` during file downloads?** It bounds concurrent GitHub API connections to avoid socket exhaustion and secondary rate limits.
22. **How does keyword fallback search work?** Scores chunks by term frequency across `file_path`, `symbol_name`, and `content`, with a boost for exact phrase matches.
23. **Why store `commit_sha` on every analysis?** It guarantees immutable, reproducible GitHub permalinks (`blob/<sha>/path#L1-L10`) and enables exact cache invalidation when `main` advances.
24. **How does the Contribution Roadmap distinguish facts from AI?** Each step carries `source_type`: `"verified_docs"` vs `"ai_recommended"`, and checklist progress is persisted via `PUT /roadmap/progress`.
25. **How is CORS secured?** `CORSMiddleware` only allows origins listed in `ALLOWED_ORIGINS`.
26. **How is API abuse mitigated?** `InMemoryRateLimiter` enforces a sliding-window per-IP request limit on expensive endpoints.
27. **What testing strategy did you use?** Pytest unit/integration tests for security, parsers, chunking, citations, and FastAPI routes; Vitest + React Testing Library for frontend components; live E2E verification against `pallets/itsdangerous`.
28. **What is the purpose of `code_chunks` overlap?** A 12-line overlap prevents functions or logic split across an 80-line boundary from losing context.
29. **Why did you build a custom SVG logo and React Flow canvas?** To give RepoMind a distinctive developer-tool identity and interactive graph exploration without heavy 3D bundle bloat.
30. **What would you build next?** Multi-repo comparison, Tree-sitter grammars for Go/Rust/Java symbols, and OAuth-based private repo support.

## 4. Hands-On Exercises
1. Add a new language extension (e.g., `.svelte`) to `SUPPORTED_CODE_EXTENSIONS` in `backend/app/core/security.py` and write a unit test in `backend/tests/test_security_and_parsers.py`.
2. Add a new filter pill (e.g., `"high-comments"`) in `frontend/src/features/workspace/IssuesView.tsx`.
3. Inspect `backend/app/rag/gemini_provider.py` and trace how `validate_citations` handles an out-of-range line number.
