# Retrieval-Augmented Generation (RAG) Pipeline

RepoMind's RAG pipeline grounds AI answers in actual repository source code rather than model memory.

```mermaid
flowchart LR
  Files["Analyzed Source Files"] --> Chunker["chunk_source_file() (80 lines, 12 overlap)"]
  Chunker --> Chunks["code_chunks (file_path, start_line, end_line, symbol)"]
  Chunks --> Embed["Gemini text-embedding-004"]
  Embed --> Store["embeddings table (pgvector / JSON vector)"]
  Query["User Question"] --> QEmbed["Query Embedding"]
  QEmbed --> Sim["Cosine Similarity Ranking (or Keyword Fallback)"]
  Store --> Sim
  Sim --> TopK["Top-K Code Chunks"]
  TopK --> Prompt["Untrusted Context Wrapper + System Rules"]
  Prompt --> LLM["Gemini Chat Model (gemini-2.5-flash)"]
  LLM --> Validate["validate_citations() against snapshot"]
  Validate --> Response["Answer + Verified GitHub Permalinks"]
```

## Graceful Degradation
If `GEMINI_API_KEY` is unset or embeddings are unavailable, `search_code_chunks()` automatically falls back to multi-term keyword scoring across `file_path`, `symbol_name`, and `content`.
