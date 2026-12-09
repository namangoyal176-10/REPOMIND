import React from "react";
import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <div className="max-w-md w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="font-heading text-2xl font-bold mb-2">Page Not Found</h1>
        <p className="text-sm text-[var(--text-secondary)] mb-6">
          The requested RepoMind route does not exist. Return to the landing page or open the workspace.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition"
          >
            <Home className="h-4 w-4" />
            Landing Page
          </Link>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition"
          >
            Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
