import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import LandingPage from "@/app/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("LandingPage", () => {
  it("renders hero heading and repository URL input", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Understand Any Codebase\./i)).toBeInTheDocument();
    expect(screen.getByLabelText("GitHub repository URL")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Analyze Repository/i })).toBeInTheDocument();
  });

  it("shows validation error when submitting empty repository URL", () => {
    render(<LandingPage />);
    fireEvent.click(screen.getByRole("button", { name: /Analyze Repository/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Please enter a public GitHub repository URL/i);
  });

  it("renders example repository shortcuts", () => {
    render(<LandingPage />);
    expect(screen.getByRole("button", { name: "tiangolo/fastapi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "pallets/flask" })).toBeInTheDocument();
  });
});
