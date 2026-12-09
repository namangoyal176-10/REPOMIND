# System Architecture

RepoMind uses a decoupled full-stack monorepo architecture with a Next.js App Router frontend and a FastAPI Python backend.

## High-Level System Architecture

```mermaid
flowchart LR
  User["Developer Browser"] --> FE["Next.js 15 Frontend (React Flow, Recharts, Tailwind)"]
  FE -->|"REST JSON /api/v1/*"| API["FastAPI Backend"]
  API -->|"REST API v3"| GH["GitHub Public API"]
  API -->|"Static AST & Regex"| Parser["Code Parser & Dependency Graph Builder"]
  API -->|"Chunking & Embeddings"| RAG["Gemini AI Provider (google-genai)"]
  API -->|"SQLAlchemy 2.x"| DB["PostgreSQL + pgvector / SQLite Fallback"]
```

## 12-Stage Repository Analysis Pipeline

```mermaid
flowchart TD
  S1["1. Validate HTTPS GitHub URL"] --> S2["2. Fetch Repo Metadata"]
  S2 --> S3["3. Resolve Default Branch Commit SHA"]
  S3 --> S4["4. Check Cache (repo_id + commit_sha)"]
  S4 -->|Cache Hit| Done["Return Cached Analysis"]
  S4 -->|Cache Miss| S5["5. Fetch Recursive File Tree"]
  S5 --> S6["6. Exclude Secrets, Binaries & node_modules"]
  S6 --> S7["7. Bounded Concurrent File Download (<=300 files, <=10MB)"]
  S7 --> S8["8. Static AST/JS Parsing & Dependency Graph"]
  S8 --> S9["9. Line-Bounded Code Chunking"]
  S9 --> S10["10. Optional Gemini Summary & Embeddings"]
  S10 --> S11["11. Persist Snapshot in DB"]
  S11 --> Done
```

## Engineering Trade-offs & Limitations
- **Static Parsing vs. Full Compiler Resolution**: Python uses stdlib `ast.parse`; JS/TS uses regex import extraction. Dynamic `import()` expressions or complex path aliases beyond `@/` may appear as unresolved edges.
- **Partial Analysis on Huge Repositories**: Bounded resource limits (300 source files, 200 KB/file, 10 MB total) keep analysis fast and memory-safe, while clearly disclosing partial coverage in the UI.
- **Zero-Config Local MVP**: SQLite works out of the box without Docker or Postgres; PostgreSQL + `pgvector` is supported via `DATABASE_URL` for production.
