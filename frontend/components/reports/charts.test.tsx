import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryBars, CompletionColumns } from "./charts";

const cat = (name: string, actualSeconds: number, percent: number) => ({
  categoryId: name, name, color: "#2563EB", activities: 1, plannedMinutes: 60, actualSeconds, percent,
});

describe("CategoryBars", () => {
  it("ranks categories by time and skips empty ones", () => {
    render(<CategoryBars data={[cat("Reading", 600, 25), cat("Office", 1800, 75), cat("Idle", 0, 0)]} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual([expect.stringContaining("Office"), expect.stringContaining("Reading")]);
    expect(screen.queryByText("Idle")).toBeNull();
  });

  it("shows an empty message without tracked time", () => {
    render(<CategoryBars data={[]} />);
    expect(screen.getByText("No tracked time in this period.")).toBeTruthy();
  });
});

describe("CompletionColumns", () => {
  const day = (date: string, completed: number, total: number) => ({
    date, completed, total, completionPercent: total ? Math.round((completed / total) * 100) : 0, actualSeconds: 60, plannedMinutes: 60,
  });

  it("only plots days up to statsThrough and labels each for screen readers", () => {
    globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} } as unknown as typeof ResizeObserver;
    render(<CompletionColumns days={[day("2026-12-01", 1, 2), day("2026-12-02", 2, 2), day("2026-12-03", 0, 2)]} statsThrough="2026-12-02" />);
    expect(screen.getByLabelText(/Tue 1 Dec: 50% \(1 of 2\)/)).toBeTruthy();
    expect(screen.getByLabelText(/Wed 2 Dec: 100%/)).toBeTruthy();
    expect(screen.queryByLabelText(/3 Dec/)).toBeNull();
  });
});
