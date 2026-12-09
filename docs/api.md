# REST API Reference (`/api/v1`)

Base URL: `http://localhost:8000` (interactive OpenAPI docs at `/docs`).

## Request Lifecycle

```mermaid
sequenceDiagram
  participant Client
  participant FastAPI
  participant GitHub
  participant DB
  Client->>FastAPI: POST /api/v1/repositories/analyze
  FastAPI->>FastAPI: Validate GitHub URL & Rate Limit
  FastAPI->>GitHub: GET /repos/{owner}/{repo} & branch SHA
  FastAPI->>DB: Check cache (repo_id, commit_sha)
  FastAPI-->>Client: 200 {analysis_id, status, cached}
  Client->>FastAPI: Poll GET /api/v1/analyses/{id}/status
  FastAPI-->>Client: 200 {status: "completed", progress_percent: 100}
```

## Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health, AI availability, database engine, GitHub token status |
| `POST` | `/api/v1/repositories/analyze` | Validate URL and start or return cached analysis |
| `GET` | `/api/v1/analyses` | List recent/saved repository analyses |
| `POST` | `/api/v1/analyses/{id}/favorite` | Toggle favorite flag |
| `DELETE` | `/api/v1/analyses/{id}` | Delete an analysis snapshot |
| `GET` | `/api/v1/analyses/{id}/status` | Poll analysis stage and progress percentage |
| `GET` | `/api/v1/analyses/{id}/overview` | Repository metadata, language stats, frameworks, AI summary |
| `GET` | `/api/v1/analyses/{id}/tree` | Nested directory tree of repository files |
| `GET` | `/api/v1/analyses/{id}/files?path=...` | Source file content, parsed symbols, imports |
| `GET` | `/api/v1/analyses/{id}/graph` | Dependency graph nodes and edges |
| `POST` | `/api/v1/analyses/{id}/explain` | AI explanation for a file or selected snippet |
| `POST` | `/api/v1/analyses/{id}/chat` | Repository-aware RAG chat with validated citations |
| `POST` | `/api/v1/analyses/{id}/search` | Semantic vector or keyword code search |
| `GET` | `/api/v1/analyses/{id}/issues` | Open GitHub issues (PRs excluded) |
| `POST` | `/api/v1/analyses/{id}/issues/guidance` | AI-assisted contribution guidance for an issue |
| `POST` | `/api/v1/analyses/{id}/roadmap` | Generate or retrieve contribution roadmap |
| `PUT` | `/api/v1/analyses/{id}/roadmap/progress` | Persist completed roadmap steps |
