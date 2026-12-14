"use client";

import { SelectField } from "@/components/ui/field";
import type { RepeatType } from "@/types/activity";
import { cn } from "@/utils/cn";
import { WEEKDAY_OPTIONS } from "@/utils/time";

export function RepeatFields({
  repeatType,
  repeatDays,
  onChange,
  error,
}: {
  repeatType: RepeatType;
  repeatDays: number[];
  onChange: (type: RepeatType, days: number[]) => void;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <SelectField label="Repeat" value={repeatType} onChange={(e) => onChange(e.target.value as RepeatType, repeatDays)}>
        <option value="DAILY">Every day</option>
        <option value="WEEKDAYS">Monday to Friday</option>
        <option value="WEEKENDS">Weekends</option>
        <option value="CUSTOM">Custom days</option>
      </SelectField>
      {repeatType === "CUSTOM" && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Days</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_OPTIONS.map((d) => {
              const on = repeatDays.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange("CUSTOM", on ? repeatDays.filter((x) => x !== d.value) : [...repeatDays, d.value])}
                  className={cn(
                    "h-9 min-w-11 rounded-lg border px-2 text-sm font-medium",
                    on
                      ? "border-primary-600 bg-primary-600 text-white"
                      : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300",
                  )}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
          {error && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
        </fieldset>
      )}
    </div>
  );
}
