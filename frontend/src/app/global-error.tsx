"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-[#07070B] text-[#F5F5F7] p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-[#272735] bg-[#15151F] p-8 text-center">
          <h2 className="text-xl font-semibold mb-2">Application Error</h2>
          <p className="text-sm text-[#A1A1AA] mb-6">
            {error.message || "A critical error occurred. Please reload the page."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[#8B5CF6] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition cursor-pointer"
          >
            Reload Application
          </button>
        </div>
      </body>
    </html>
  );
}
