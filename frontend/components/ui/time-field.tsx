"use client";

import { useId } from "react";
import type { TimeFormat } from "@/types/user";
import { cn } from "@/utils/cn";
import { ClockIcon } from "./icons";

const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

const select =
  "h-11 cursor-pointer appearance-none rounded-xl border border-neutral-200 bg-white px-3 text-center text-sm tabular-nums text-neutral-900 shadow-xs transition-colors hover:border-neutral-300 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100";

interface Props {
  label: string;
  /** "HH:MM" (24 h) or "" when not set. */
  value: string;
  onChange: (value: string) => void;
  /** The user's time-format setting; controls 12 h (with AM/PM) or 24 h display. */
  format: TimeFormat;
  hint?: string;
}

/**
 * Time selector that always follows the user's 12 h / 24 h setting (native
 * time inputs follow the browser locale instead). Value stays "HH:MM" 24 h.
 */
export function TimeField({ label, value, onChange, format, hint }: Props) {
  const id = useId();
  const [h, m] = value ? value.split(":").map(Number) : [null, null];
  const minute = m === null ? "" : String(m).padStart(2, "0");
  const minutes = minute && !MINUTES.includes(minute) ? [...MINUTES, minute].sort() : MINUTES;
  const is12 = format === "12h";
  const pm = h !== null && h >= 12;
  const hourShown = h === null ? "" : is12 ? String(h % 12 === 0 ? 12 : h % 12) : String(h).padStart(2, "0");

  const emit = (hour24: number | null, min: string) => {
    if (hour24 === null) return onChange("");
    onChange(`${String(hour24).padStart(2, "0")}:${min || "00"}`);
  };
  const to24 = (hour: number, isPm: boolean) => (is12 ? (hour % 12) + (isPm ? 12 : 0) : hour);

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{label}</span>
      <div className="flex items-center gap-1.5">
        <ClockIcon size={16} className="mr-0.5 shrink-0 text-primary-600" />
        <select
          aria-label={`${label} hour`}
          value={hourShown}
          onChange={(e) => emit(e.target.value === "" ? null : to24(Number(e.target.value), pm), minute)}
          className={cn(select, "w-[4.5rem]")}
        >
          <option value="">--</option>
          {(is12 ? Array.from({ length: 12 }, (_, i) => String(i + 1)) : Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"))).map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <span aria-hidden="true" className="font-semibold text-neutral-400">:</span>
        <select
          aria-label={`${label} minute`}
          value={minute}
          disabled={h === null}
          onChange={(e) => emit(h, e.target.value)}
          className={cn(select, "w-[4.5rem] disabled:cursor-not-allowed disabled:opacity-50")}
        >
          <option value="">--</option>
          {minutes.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        {is12 && (
          <select
            aria-label={`${label} AM or PM`}
            value={h === null ? "AM" : pm ? "PM" : "AM"}
            disabled={h === null}
            onChange={(e) => h !== null && emit(to24(h % 12 === 0 ? 12 : h % 12, e.target.value === "PM"), minute)}
            className={cn(select, "w-[4.75rem] disabled:cursor-not-allowed disabled:opacity-50")}
          >
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        )}
      </div>
      {hint && <p className="text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}
