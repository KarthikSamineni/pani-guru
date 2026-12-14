import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OverlapWarning } from "./overlap-warning";

const o = (id: string, activityDate?: string) => ({ id, title: `Task ${id}`, startTime: "06:00", endTime: "07:00", activityDate });

describe("OverlapWarning", () => {
  it("names the day when the clash is on another date", () => {
    render(<OverlapWarning date="2026-12-05" format="12h" details={{ overlaps: [o("a", "2026-12-06"), o("b", "2026-12-04"), o("c", "2026-12-05")] }} />);
    expect(screen.getByText(/Task a/).textContent).toBe("Task a (Sun 6 Dec, next day: 6:00 AM – 7:00 AM)");
    expect(screen.getByText(/Task b/).textContent).toBe("Task b (Fri 4 Dec, previous day: 6:00 AM – 7:00 AM)");
    expect(screen.getByText(/Task c/).textContent).toBe("Task c (6:00 AM – 7:00 AM)");
  });

  it("shows only times when no date is known (regular schedule)", () => {
    render(<OverlapWarning format="24h" details={{ overlaps: [o("a")] }} />);
    expect(screen.getByText(/Task a/).textContent).toBe("Task a (06:00 – 07:00)");
  });
});
