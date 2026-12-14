"use client";

import { liveSeconds } from "@/components/providers/active-timer-provider";
import { PlusIcon } from "@/components/ui/icons";
import { isTimed, type DailyActivity, type Timed } from "@/types/activity";
import type { TimeFormat } from "@/types/user";
import { formatRange, minutesToTime, timeToMinutes } from "@/utils/time";
import { ActivityCard, type ActivityAction } from "./activity-card";
import { CarryOverCard } from "./carry-over-card";

interface Props {
  activities: DailyActivity[];
  /** Previous day's overnight activities, shown first. */
  carryOver?: DailyActivity[];
  timeFormat: TimeFormat;
  nowMs: number;
  fetchedAt: number;
  /** Minutes since midnight now, when the date shown is today; otherwise null. */
  nowMinutes: number | null;
  busyId: string | null;
  showGaps?: boolean;
  onAction: (action: ActivityAction, activity: DailyActivity) => void;
  onAddAt?: (startTime: string, endTime: string) => void;
  onOpenDay?: (date: string) => void;
}

function isCurrent(a: Timed<DailyActivity>, nowMin: number | null): boolean {
  if (nowMin === null || a.status === "CANCELLED" || a.status === "SKIPPED") return false;
  const s = timeToMinutes(a.startTime);
  const e = timeToMinutes(a.endTime);
  return e > s ? nowMin >= s && nowMin < e : nowMin >= s || nowMin < e;
}

/** Chronological timeline. Free gaps of 30+ minutes offer a quick "add here". */
export function ActivityTimeline({ activities, carryOver = [], timeFormat, nowMs, fetchedAt, nowMinutes, busyId, showGaps, onAction, onAddAt, onOpenDay }: Props) {
  const items: Array<{ type: "activity"; a: Timed<DailyActivity> } | { type: "gap"; start: number; end: number }> = [];
  const carried = carryOver.filter(isTimed);
  const anytime = activities.filter((a) => !isTimed(a));
  // Free time starts after whatever carried over from last night (or 6 AM).
  const carriedUntil = carried.reduce((m, a) => Math.max(m, timeToMinutes(a.endTime)), 0);
  let cursor = showGaps ? Math.max(6 * 60, carriedUntil) : Number.POSITIVE_INFINITY;
  for (const a of activities.filter(isTimed)) {
    const s = timeToMinutes(a.startTime);
    if (showGaps && s - cursor >= 30) items.push({ type: "gap", start: cursor, end: s });
    items.push({ type: "activity", a });
    const e = timeToMinutes(a.endTime);
    cursor = Math.max(cursor, e > s ? e : 1440);
  }

  return (
    <ol className="relative flex flex-col gap-3 border-l-2 border-primary-100 pl-4 sm:pl-6 dark:border-neutral-800">
      {carried.map((a) => (
        <li key={`carry-${a.id}`} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[21px] top-5 h-2.5 w-2.5 rounded-full border-2 border-dashed border-neutral-400 bg-white sm:-left-[29px] dark:bg-neutral-950"
          />
          <CarryOverCard
            activity={a}
            liveSeconds={liveSeconds(a, nowMs, fetchedAt)}
            timeFormat={timeFormat}
            isCurrent={nowMinutes !== null && a.status !== "SKIPPED" && nowMinutes < timeToMinutes(a.endTime)}
            busy={busyId === a.id}
            onAction={onAction}
            onOpenDay={(d) => onOpenDay?.(d)}
          />
        </li>
      ))}
      {items.map((item) =>
        item.type === "activity" ? (
          <li key={item.a.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[21px] top-5 h-2.5 w-2.5 rounded-full border-2 border-white sm:-left-[29px] dark:border-neutral-950"
              style={{ backgroundColor: item.a.category.color }}
            />
            <ActivityCard
              activity={item.a}
              liveSeconds={liveSeconds(item.a, nowMs, fetchedAt)}
              timeFormat={timeFormat}
              isCurrent={isCurrent(item.a, nowMinutes)}
              busy={busyId === item.a.id}
              onAction={onAction}
            />
          </li>
        ) : (
          <li key={`gap-${item.start}`}>
            <button
              type="button"
              onClick={() => onAddAt?.(minutesToTime(item.start), minutesToTime(Math.min(item.end, item.start + 60)))}
              className="flex w-full items-center gap-2 rounded-xl border border-dashed border-primary-200 bg-white/50 px-3 py-2 text-left text-sm text-neutral-500 transition-colors hover:border-primary-400 hover:bg-primary-50 hover:text-primary-700 dark:border-neutral-700 dark:bg-transparent dark:hover:text-primary-300"
            >
              <PlusIcon size={14} />
              Free {formatRange(minutesToTime(item.start), minutesToTime(item.end), timeFormat)} · add activity
            </button>
          </li>
        ),
      )}
      {anytime.length > 0 && (
        <li className="relative mt-2">
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-500">Anytime · no set time</h3>
          <ul className="flex flex-col gap-3">
            {anytime.map((a) => (
              <li key={a.id}>
                <ActivityCard
                  activity={a}
                  liveSeconds={liveSeconds(a, nowMs, fetchedAt)}
                  timeFormat={timeFormat}
                  isCurrent={false}
                  busy={busyId === a.id}
                  onAction={onAction}
                />
              </li>
            ))}
          </ul>
        </li>
      )}
    </ol>
  );
}
