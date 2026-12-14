"use client";

import { Button } from "@/components/ui/button";
import { CheckIcon, PauseIcon, PlayIcon, StopIcon } from "@/components/ui/icons";
import type { DailyActivity, Timed } from "@/types/activity";
import type { TimeFormat } from "@/types/user";
import { cn } from "@/utils/cn";
import { formatClock, formatDateShort, formatDuration, formatTime } from "@/utils/time";
import type { ActivityAction } from "./activity-card";
import { ActivityStatusBadge } from "./activity-status-badge";
import { CategoryDot } from "./category-selector";

interface Props {
  activity: Timed<DailyActivity>;
  liveSeconds: number;
  timeFormat: TimeFormat;
  isCurrent: boolean;
  busy: boolean;
  onAction: (action: ActivityAction, activity: DailyActivity) => void;
  onOpenDay: (date: string) => void;
}

/**
 * The after-midnight part of the previous day's activity (e.g. last night's
 * sleep). It belongs to, and is counted on, the previous day; here it only
 * shows context plus the timer/done controls so a running timer can be
 * stopped without switching days.
 */
export function CarryOverCard({ activity: a, liveSeconds, timeFormat, isCurrent, busy, onAction, onOpenDay }: Props) {
  const running = a.timer.state === "RUNNING";
  const paused = a.timer.state === "PAUSED";
  const open = a.status === "PENDING" || a.status === "IN_PROGRESS";
  const act = (k: ActivityAction) => () => onAction(k, a);

  return (
    <article
      aria-label={`${a.title}, continues from ${formatDateShort(a.activityDate)} until ${formatTime(a.endTime, timeFormat)}`}
      className={cn(
        "rounded-2xl border border-dashed border-primary-200 bg-primary-50/40 p-3.5 sm:p-4 dark:border-neutral-700 dark:bg-neutral-900/50",
        isCurrent && "ring-2 ring-primary-500/40",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-neutral-500">Continues from {formatDateShort(a.activityDate)}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{a.title}</h3>
            <ActivityStatusBadge status={a.status} paused={paused} />
            {isCurrent && <span className="text-xs font-medium text-primary-600 dark:text-primary-400">Now</span>}
          </div>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Until {formatTime(a.endTime, timeFormat)} <span className="text-neutral-500">(started {formatTime(a.startTime, timeFormat)})</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
            <CategoryDot color={a.category.color} label={a.category.name} />
            <span className={cn(running && "font-semibold text-primary-700 dark:text-primary-300")}>
              {running ? <span className="tabular-nums">Tracking {formatClock(liveSeconds)}</span> : `Actual ${formatDuration(liveSeconds)}`}
            </span>
            <span>Counted on {formatDateShort(a.activityDate)}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          {running && (
            <>
              <Button size="sm" variant="secondary" onClick={act("pause")} disabled={busy} aria-label={`Pause ${a.title}`}>
                <PauseIcon size={14} /> <span className="hidden sm:inline">Pause</span>
              </Button>
              <Button size="sm" onClick={act("stop")} disabled={busy} aria-label={`Stop ${a.title}`}>
                <StopIcon size={14} /> <span className="hidden sm:inline">Stop</span>
              </Button>
            </>
          )}
          {paused && (
            <>
              <Button size="sm" variant="secondary" onClick={act("resume")} disabled={busy} aria-label={`Resume ${a.title}`}>
                <PlayIcon size={14} /> <span className="hidden sm:inline">Resume</span>
              </Button>
              <Button size="sm" onClick={act("stop")} disabled={busy} aria-label={`Stop ${a.title}`}>
                <StopIcon size={14} /> <span className="hidden sm:inline">Stop</span>
              </Button>
            </>
          )}
          {open && !running && !paused && (
            <Button size="sm" onClick={act("complete")} disabled={busy} aria-label={`Complete ${a.title}`} title="Mark as completed">
              <CheckIcon size={14} /> <span className="hidden sm:inline">Done</span>
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => onOpenDay(a.activityDate)}>
            Open {formatDateShort(a.activityDate)}
          </Button>
        </div>
      </div>
    </article>
  );
}
