import { describe, expect, it } from "vitest";
import { addDays, formatClock, formatDuration, formatTime, monthBounds, repeatLabel, todayIn, weekBounds } from "./time";

describe("time utils", () => {
  it("formats times in 12h and 24h", () => {
    expect(formatTime("06:00", "12h")).toBe("6:00 AM");
    expect(formatTime("00:30", "12h")).toBe("12:30 AM");
    expect(formatTime("13:05", "12h")).toBe("1:05 PM");
    expect(formatTime("13:05", "24h")).toBe("13:05");
  });

  it("formats durations", () => {
    expect(formatDuration(5400)).toBe("1h 30m");
    expect(formatDuration(3600)).toBe("1h");
    expect(formatDuration(1800)).toBe("30m");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(65)).toBe("01:05");
  });

  it("does date math", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekBounds("2026-12-10")).toEqual({ start: "2026-12-07", end: "2026-12-13" });
    expect(monthBounds("2026-02-14")).toMatchObject({ start: "2026-02-01", end: "2026-02-28", month: 2, year: 2026 });
    expect(todayIn("Asia/Kolkata", new Date("2026-12-09T19:00:00Z"))).toBe("2026-12-10");
  });

  it("labels repeat rules", () => {
    expect(repeatLabel("WEEKDAYS", [])).toBe("Mon – Fri");
    expect(repeatLabel("CUSTOM", [6, 1])).toBe("Mon, Sat");
  });
});
