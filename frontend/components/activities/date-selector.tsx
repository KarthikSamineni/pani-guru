"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar, useOutsideClose } from "@/components/ui/calendar";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cn } from "@/utils/cn";
import { addDays, formatDateLong, relativeDayLabel } from "@/utils/time";

/** Previous / next / Today, plus the selected date that opens a calendar. */
export function DateSelector({ date, today, onChange }: { date: string; today: string; onChange: (d: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutsideClose(open, close);
  const rel = relativeDayLabel(date, today);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="icon" aria-label="Previous day" onClick={() => onChange(addDays(date, -1))}>
        <ChevronLeftIcon />
      </Button>
      <Button variant="secondary" size="icon" aria-label="Next day" onClick={() => onChange(addDays(date, 1))}>
        <ChevronRightIcon />
      </Button>
      <Button variant="secondary" disabled={date === today} onClick={() => onChange(today)} title={date === today ? "You are viewing today" : "Go to today"}>
        Today
      </Button>
      <div ref={ref} className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`Selected date: ${rel ? `${rel}, ` : ""}${formatDateLong(date)}. Choose another date`}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "flex h-10 items-center gap-2 rounded-xl border bg-white px-3.5 text-sm shadow-xs transition-colors dark:bg-neutral-900",
            open ? "border-primary-500 ring-4 ring-primary-500/15" : "border-neutral-200 hover:border-primary-300 hover:bg-primary-50 dark:border-neutral-700",
          )}
        >
          <CalendarIcon size={16} className="text-primary-600" />
          {rel && <span className="font-semibold text-primary-700 dark:text-primary-300">{rel} ·</span>}
          <span className="font-medium text-neutral-800 dark:text-neutral-100">{formatDateLong(date)}</span>
        </button>
        {open && (
          <div role="dialog" aria-label="Choose a date" className="surface absolute left-0 z-30 mt-2 p-3 shadow-(--shadow-pop)">
            <Calendar
              value={date}
              today={today}
              autoFocus
              onEscape={close}
              onSelect={(d) => {
                onChange(d);
                close();
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
