import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TimeField } from "./time-field";

describe("TimeField", () => {
  it("shows 12-hour values with AM/PM and emits 24-hour HH:MM", () => {
    const onChange = vi.fn();
    render(<TimeField label="Start time" format="12h" value="18:30" onChange={onChange} />);
    expect((screen.getByLabelText("Start time hour") as HTMLSelectElement).value).toBe("6");
    expect((screen.getByLabelText("Start time AM or PM") as HTMLSelectElement).value).toBe("PM");
    fireEvent.change(screen.getByLabelText("Start time AM or PM"), { target: { value: "AM" } });
    expect(onChange).toHaveBeenLastCalledWith("06:30");
    fireEvent.change(screen.getByLabelText("Start time hour"), { target: { value: "12" } });
    expect(onChange).toHaveBeenLastCalledWith("12:30");
  });

  it("shows 24-hour values without AM/PM", () => {
    render(<TimeField label="End time" format="24h" value="06:05" onChange={() => {}} />);
    expect((screen.getByLabelText("End time hour") as HTMLSelectElement).value).toBe("06");
    expect((screen.getByLabelText("End time minute") as HTMLSelectElement).value).toBe("05");
    expect(screen.queryByLabelText("End time AM or PM")).toBeNull();
  });

  it("can be left empty and cleared", () => {
    const onChange = vi.fn();
    render(<TimeField label="Start time" format="12h" value="09:00" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Start time hour"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});
