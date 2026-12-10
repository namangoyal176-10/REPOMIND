# Security Policy

## Reporting a Vulnerability
If you discover a security vulnerability in RepoMind, please open a private security advisory on GitHub or contact the repository maintainer directly rather than disclosing it publicly.

## Security Architecture
- **No Untrusted Code Execution**: Downloaded repository source files are parsed statically via Python `ast.parse` and regex import scanning.
- **SSRF & Path Traversal Protection**: Only `https://github.com/<owner>/<repo>` URLs are accepted; file paths are normalized and checked against `..`, absolute paths, and null bytes.
- **Secret & Binary Exclusion**: `.env`, `.pem`, `.key`, credentials, `node_modules/`, `vendor/`, and binary assets are excluded prior to ingestion.
- **Prompt Injection Defense**: Untrusted repository text sent to Gemini is wrapped in explicit delimiters with system instructions to ignore embedded directives.
- **Signed HTTP-Only Sessions**: GitHub OAuth sessions use HMAC-SHA256 signed HTTP-only cookies and never expose access tokens to client-side JavaScript.
