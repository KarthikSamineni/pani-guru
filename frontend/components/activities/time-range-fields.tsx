"use client";

import { useSession } from "@/components/providers/session-provider";
import { TimeField } from "@/components/ui/time-field";

/** Error for an optional time range ("" = not set), or null when valid. */
export function timeRangeError(start: string, end: string): string | null {
  if (!start !== !end) return "Set both start and end time, or leave both empty.";
  if (start && start === end) return "Start and end time cannot be the same.";
  return null;
}

/** Optional start/end time pair. Leaving both empty means “anytime”. */
export function TimeRangeFields({
  start,
  end,
  onChange,
}: {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
}) {
  const { settings } = useSession();
  const hasTime = Boolean(start || end);
  return (
    <fieldset className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <legend className="text-sm font-medium">Time <span className="font-normal text-neutral-500">(optional)</span></legend>
        {hasTime && (
          <button type="button" onClick={() => onChange("", "")} className="text-xs font-medium text-primary-700 hover:underline dark:text-primary-400">
            Clear time
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <TimeField label="Start time" format={settings.timeFormat} value={start} onChange={(v) => onChange(v, end)} />
        <TimeField
          label="End time"
          format={settings.timeFormat}
          value={end}
          onChange={(v) => onChange(start, v)}
          hint={start && end && end < start ? "Ends the next day" : undefined}
        />
      </div>
      {!hasTime && <p className="text-xs text-neutral-500">No time? It goes to “Anytime” for the day. You can add a time later.</p>}
    </fieldset>
  );
}
