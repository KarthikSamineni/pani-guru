import { Alert } from "@/components/ui/alert";
import type { OverlapDetails } from "@/types/activity";
import type { TimeFormat } from "@/types/user";
import { addDays, formatDateShort, formatRange } from "@/utils/time";

interface Props {
  details: OverlapDetails;
  format: TimeFormat;
  /** The date being edited. Clashes on another day (across midnight) name that day. */
  date?: string;
}

function dayNote(activityDate: string | undefined, date: string | undefined): string | null {
  if (!activityDate || !date || activityDate === date) return null;
  const rel = activityDate === addDays(date, 1) ? "next day" : activityDate === addDays(date, -1) ? "previous day" : null;
  return rel ? `${formatDateShort(activityDate)}, ${rel}` : formatDateShort(activityDate);
}

export function OverlapWarning({ details, format, date }: Props) {
  return (
    <Alert tone="warning">
      <p className="font-medium">This time overlaps with:</p>
      <ul className="mt-1 list-disc pl-5">
        {details.overlaps.map((o) => {
          const note = dayNote(o.activityDate, date);
          return (
            <li key={o.id}>
              {o.title} ({note ? `${note}: ` : ""}
              {formatRange(o.startTime, o.endTime, format)})
            </li>
          );
        })}
      </ul>
      <p className="mt-1">Save anyway if this is intentional.</p>
    </Alert>
  );
}

export function isOverlapDetails(d: unknown): d is OverlapDetails {
  return typeof d === "object" && d !== null && Array.isArray((d as OverlapDetails).overlaps);
}
