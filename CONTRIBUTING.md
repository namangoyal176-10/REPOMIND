# Contributing to RepoMind

Thank you for your interest in contributing to **RepoMind**!

## Development Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/namangoyal176-10/REPOMIND.git
   cd REPOMIND
   ```
2. Copy `.env.example` to `backend/.env` and configure optional keys (`GITHUB_TOKEN`, `GEMINI_API_KEY`).
3. Start the FastAPI backend:
   ```bash
   cd backend
   python3.11 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   .venv/bin/uvicorn app.main:app --reload --port 8000
   ```
4. Start the Next.js frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Quality Checks Before Opening a PR

```bash
# Backend
cd backend && .venv/bin/pytest -v && .venv/bin/ruff check app tests

# Frontend
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
```

## Security & AI Guidelines
- Never commit `.env` files, API keys, or local `.db` files.
- Never execute untrusted code from analyzed repositories.
- Keep all AI citations grounded in verified repository snapshots.
