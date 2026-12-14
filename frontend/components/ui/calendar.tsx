"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { addDays, isoWeekday, monthBounds } from "@/utils/time";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthLabel(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

function fullLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function shiftMonth(date: string, delta: number): string {
  const [y, m] = date.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + delta, 1));
  return first.toISOString().slice(0, 10);
}

interface CalendarProps {
  /** Selected date (YYYY-MM-DD) or "" for none. */
  value: string;
  onSelect: (date: string) => void;
  /** The user's "today", highlighted in the grid. */
  today: string;
  min?: string;
  max?: string;
  /** Focus the selected (or today's) day when the calendar appears. */
  autoFocus?: boolean;
  onEscape?: () => void;
}

/** Month grid (Monday first) with keyboard support: arrows, Home/End, PageUp/PageDown, Enter, Esc. */
export function Calendar({ value, onSelect, today, min, max, autoFocus, onEscape }: CalendarProps) {
  const [focus, setFocus] = useState(value || today);
  const grid = useRef<HTMLDivElement>(null);
  const view = monthBounds(focus);
  const first = addDays(view.start, 1 - isoWeekday(view.start));
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const weeks = days[35] > view.end ? 5 : 6;
  const disabled = (d: string) => (min !== undefined && d < min) || (max !== undefined && d > max);

  const moved = useRef(false);
  useEffect(() => {
    if (!autoFocus && !moved.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focus}"]`)?.focus();
  }, [focus, autoFocus]);

  function move(next: string) {
    moved.current = true;
    setFocus(next);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const keys: Record<string, () => string> = {
      ArrowLeft: () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7),
      ArrowDown: () => addDays(focus, 7),
      Home: () => addDays(focus, 1 - isoWeekday(focus)),
      End: () => addDays(focus, 7 - isoWeekday(focus)),
      PageUp: () => shiftMonth(focus, -1),
      PageDown: () => shiftMonth(focus, 1),
    };
    if (keys[e.key]) {
      e.preventDefault();
      move(keys[e.key]());
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onEscape?.();
    }
  }

  return (
    <div className="w-[18.5rem] select-none">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => move(shiftMonth(focus, -1))} className="rounded-lg p-1.5 text-neutral-600 transition-colors hover:bg-primary-50 hover:text-primary-700">
          <ChevronLeftIcon size={18} />
        </button>
        <p className="text-sm font-semibold" aria-live="polite">{monthLabel(focus)}</p>
        <button type="button" aria-label="Next month" onClick={() => move(shiftMonth(focus, 1))} className="rounded-lg p-1.5 text-neutral-600 transition-colors hover:bg-primary-50 hover:text-primary-700">
          <ChevronRightIcon size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-neutral-500">
        {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
      </div>
      <div ref={grid} role="grid" aria-label={monthLabel(focus)} className="mt-1 grid grid-cols-7 gap-1" onKeyDown={onKeyDown}>
        {days.slice(0, weeks * 7).map((d) => {
          const inMonth = d >= view.start && d <= view.end;
          const selected = d === value;
          const isToday = d === today;
          const off = disabled(d);
          return (
            <button
              key={d}
              type="button"
              role="gridcell"
              data-date={d}
              tabIndex={d === focus ? 0 : -1}
              disabled={off}
              aria-selected={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${fullLabel(d)}${isToday ? ", today" : ""}`}
              onClick={() => onSelect(d)}
              className={cn(
                "h-9 rounded-lg text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                inMonth ? "text-neutral-800 dark:text-neutral-100" : "text-neutral-400",
                selected
                  ? "bg-primary-600 font-semibold text-white shadow-sm shadow-primary-600/30"
                  : isToday
                    ? "font-semibold text-primary-700 ring-1 ring-primary-300 ring-inset hover:bg-primary-50"
                    : "hover:bg-primary-50 hover:text-primary-700",
              )}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-end border-t border-neutral-100 pt-2">
        <button type="button" disabled={disabled(today)} onClick={() => onSelect(today)} className="rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-40">
          Go to today
        </button>
      </div>
    </div>
  );
}

/** Closes a popover on outside click. */
export function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);
  return ref;
}
