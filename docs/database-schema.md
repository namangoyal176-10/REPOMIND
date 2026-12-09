# Database Schema

RepoMind uses SQLAlchemy 2.x ORM models (`backend/app/models/db_models.py`) compatible with both PostgreSQL (`pgvector`) and SQLite.

## Entity Relationship Diagram

```mermaid
erDiagram
  repositories ||--o{ repository_analyses : has
  repository_analyses ||--o{ source_files : contains
  repository_analyses ||--o{ code_chunks : contains
  repository_analyses ||--o{ dependency_nodes : has
  repository_analyses ||--o{ dependency_edges : has
  repository_analyses ||--o{ conversations : has
  repository_analyses ||--o{ saved_roadmaps : has
  source_files ||--o{ code_chunks : splits_into
  code_chunks ||--o| embeddings : has_vector
  conversations ||--o{ messages : contains
```

## Caching Strategy
Analyses are uniquely keyed by `(repository_id, commit_sha)`. Submitting the same repository URL when the default branch HEAD SHA has not changed returns the cached analysis immediately unless `force_refresh: true` is passed.
