"use client";

import { useCallback, useId, useState } from "react";
import { cn } from "@/utils/cn";
import { formatDateLong, todayIn } from "@/utils/time";
import { Calendar, useOutsideClose } from "./calendar";
import { CalendarIcon } from "./icons";

interface Props {
  label: string;
  value: string;
  onChange: (date: string) => void;
  min?: string;
  max?: string;
  hint?: string;
  /** Allows clearing the date. */
  optional?: boolean;
  placeholder?: string;
  className?: string;
  /** Float the calendar over the page (filters). Default: inline, safe inside dialogs. */
  floating?: boolean;
}

/**
 * Form date input with an inline calendar (inline rather than floating so it is
 * never clipped inside scrolling dialogs).
 */
export function DateField({ label, value, onChange, min, max, hint, optional, placeholder = "Choose a date", className, floating }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const outside = useOutsideClose(open && Boolean(floating), close);
  const today = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone);

  return (
    <div ref={outside} className={cn("relative flex flex-col gap-1.5", className)}>
      <span id={`${id}-label`} className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{label}</span>
      <div className="flex gap-2">
        <button
          type="button"
          aria-labelledby={`${id}-label ${id}-value`}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "flex h-11 w-full items-center gap-2 rounded-xl border bg-white px-3.5 text-left text-sm shadow-xs transition-colors dark:bg-neutral-900",
            open ? "border-primary-500 ring-4 ring-primary-500/15" : "border-neutral-200 hover:border-neutral-300 dark:border-neutral-700",
          )}
        >
          <CalendarIcon size={16} className="shrink-0 text-primary-600" />
          <span id={`${id}-value`} className={cn("truncate", !value && "text-neutral-400")}>{value ? formatDateLong(value) : placeholder}</span>
        </button>
        {optional && value && (
          <button type="button" onClick={() => onChange("")} className="shrink-0 rounded-xl px-2 text-xs font-semibold text-primary-700 hover:bg-primary-50">
            Clear
          </button>
        )}
      </div>
      {open && (
        <div className={cn("surface w-fit p-3", floating && "absolute top-full left-0 z-30 mt-1 shadow-(--shadow-pop)")}>
          <Calendar
            value={value}
            today={today}
            min={min}
            max={max}
            autoFocus
            onEscape={close}
            onSelect={(d) => {
              onChange(d);
              close();
            }}
          />
        </div>
      )}
      {hint && <p className="text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}
