# AGENTS.md — RepoMind Engineering & Agent Guidelines

This document defines the architecture conventions, security invariants, and development workflow for RepoMind.

## Architecture Overview
- **Frontend (`frontend/`)**: Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons, React Flow, Recharts.
- **Backend (`backend/`)**: Python 3.11+, FastAPI, Pydantic v2, HTTPX, SQLAlchemy 2.x, Alembic.
- **Database**: PostgreSQL + `pgvector` for production/Supabase; SQLite fallback (`repomind.db`) for zero-config local MVP.
- **AI Provider**: Google Gemini (`google-genai` SDK) behind a clean provider interface. All AI features degrade gracefully when `GEMINI_API_KEY` is unset.

## Core Engineering & Security Rules
1. **Never execute untrusted repository code.** All downloaded repository files are treated strictly as untrusted data.
2. **Strict SSRF & Path Traversal Protection**:
   - Only `https://github.com/<owner>/<repo>` URLs are accepted.
   - File paths are normalized and validated against directory traversal (`..`, absolute paths, null bytes).
3. **Secret & Binary Exclusion**:
   - Never fetch or send `.env`, `.pem`, `.key`, credentials, `node_modules/`, `vendor/`, or binary assets.
4. **Prompt Injection Defense**:
   - Source code and READMEs sent to the LLM are wrapped as untrusted context with explicit system instructions to ignore directives inside analyzed code.
5. **Grounded Citations**:
   - AI-cited file paths and line ranges are validated against the analyzed snapshot before returning to the user.
6. **Honesty in UI & Data**:
   - Never fabricate GitHub metrics, confidence percentages, or fake AI responses.
   - Clearly distinguish verified GitHub data from AI-generated recommendations.

## Local Development Commands
- **Backend**: `cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000`
- **Frontend**: `cd frontend && npm run dev`
- **Backend Tests**: `cd backend && .venv/bin/pytest`
- **Frontend Tests**: `cd frontend && npm test`
