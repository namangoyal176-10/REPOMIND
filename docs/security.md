# Security Architecture

RepoMind treats all external repository contents as **untrusted data**.

## Implemented Protections
1. **Strict SSRF Prevention (`backend/app/core/security.py`)**:
   - `parse_and_validate_github_url` enforces `https` scheme, exact `github.com` host, no embedded credentials, and regex-validated owner/repo names.
   - HTTPX requests disable automatic redirects (`follow_redirects=False`).
2. **Path Traversal Protection**:
   - `sanitize_repo_path` rejects null bytes, leading slashes, and `..` segments after POSIX normalization.
3. **Secret & Binary Exclusion**:
   - `.env`, `.env.*`, `.pem`, `.key`, `id_rsa`, `credentials.json`, `node_modules/`, `vendor/`, `.git/`, lockfiles, and binary extensions are excluded before download.
4. **Zero Arbitrary Code Execution**:
   - Python files are parsed using `ast.parse` (AST construction only, no `exec`/`eval` or subprocesses). JS/TS files use regex scanning.
5. **Prompt Injection Defense (`backend/app/rag/gemini_provider.py`)**:
   - Source code, READMEs, and issue bodies are wrapped in explicit `BEGIN UNTRUSTED ...` delimiters with system instructions to ignore directives inside analyzed content.
6. **Citation Validation**:
   - `validate_citations` verifies every AI-cited file path exists in the analyzed snapshot and clamps line ranges to the file's actual line count.
7. **Rate Limiting & Resource Bounds**:
   - Per-IP sliding-window rate limiter (`RATE_LIMIT_PER_MINUTE`), bounded file count (`MAX_SOURCE_FILES=300`), per-file size (`200 KB`), and total size (`10 MB`).

## Disclosure
When `GEMINI_API_KEY` is configured, selected public repository metadata and source chunks are sent to the Google Gemini API. Never analyze private or sensitive repositories without authorization.
