import { describe, expect, it } from "vitest";
import { formatRange } from "@/utils/time";
import { timeRangeError } from "./time-range-fields";

describe("optional activity times", () => {
  it("accepts both times or neither", () => {
    expect(timeRangeError("", "")).toBeNull();
    expect(timeRangeError("22:00", "06:00")).toBeNull();
    expect(timeRangeError("09:00", "")).toMatch(/both/);
    expect(timeRangeError("", "10:00")).toMatch(/both/);
    expect(timeRangeError("09:00", "09:00")).toMatch(/same/);
  });

  it("shows Anytime for an activity without a time", () => {
    expect(formatRange(null, null, "12h")).toBe("Anytime");
    expect(formatRange("06:00", "07:00", "24h")).toBe("06:00 – 07:00");
  });
});
