# Deployment Guide

RepoMind is designed for local development and cloud deployment on **Vercel** (Frontend), **Render** (Backend), and **Supabase** (PostgreSQL + `pgvector`).

## 1. Local Development (Zero-Config SQLite)
1. Copy `.env.example` to `backend/.env` and optionally set `GITHUB_TOKEN` and `GEMINI_API_KEY`.
2. Backend:
   ```bash
   cd backend
   python3.11 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   .venv/bin/uvicorn app.main:app --reload --port 8000
   ```
3. Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## 2. Docker Compose (PostgreSQL + pgvector)
```bash
docker compose up --build
```

## 3. Cloud Deployment
- **Database (Supabase)**: Create a Supabase project, enable the `vector` extension (`CREATE EXTENSION IF NOT EXISTS vector;`), and copy the PostgreSQL connection string (`postgresql+psycopg://...`).
- **Backend (Render)**: Deploy `backend/` as a Python Web Service with start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, setting `DATABASE_URL`, `ALLOWED_ORIGINS` (your Vercel domain), `GITHUB_TOKEN`, and `GEMINI_API_KEY`. Health check path: `/health`.
- **Frontend (Vercel)**: Import `frontend/` as the root directory, set `NEXT_PUBLIC_API_URL` to your Render backend URL, and deploy.
