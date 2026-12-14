"use client";

import { Button } from "@/components/ui/button";
import { CheckIcon, ClockIcon, DoneIcon, MoreIcon, PauseIcon, PlayIcon, StopIcon } from "@/components/ui/icons";
import { Menu, type MenuItem } from "@/components/ui/menu";
import type { DailyActivity } from "@/types/activity";
import type { TimeFormat } from "@/types/user";
import { cn } from "@/utils/cn";
import { formatClock, formatDuration, formatMinutes, formatRange } from "@/utils/time";
import { ActivityStatusBadge } from "./activity-status-badge";
import { CategoryDot } from "./category-selector";

export type ActivityAction =
  | "start" | "pause" | "resume" | "stop" | "complete" | "edit" | "move"
  | "skip" | "cancel" | "reopen" | "delete" | "time";

interface Props {
  activity: DailyActivity;
  liveSeconds: number;
  timeFormat: TimeFormat;
  isCurrent: boolean;
  busy: boolean;
  onAction: (action: ActivityAction, activity: DailyActivity) => void;
}

/** Per-status accent: left bar colour plus a light tint for finished states. */
const STATUS_STYLE: Record<DailyActivity["status"], string> = {
  COMPLETED: "border-l-green-500 bg-green-50/70 dark:bg-green-950/30",
  IN_PROGRESS: "border-l-primary-600 bg-primary-50/50 dark:bg-primary-950/30",
  PENDING: "border-l-secondary-400",
  SKIPPED: "border-l-orange-400 bg-orange-50/50 dark:bg-orange-950/20",
  CANCELLED: "border-l-red-300 bg-neutral-50 dark:bg-neutral-900",
};

export function ActivityCard({ activity: a, liveSeconds, timeFormat, isCurrent, busy, onAction }: Props) {
  const open = a.status === "PENDING" || a.status === "IN_PROGRESS";
  const running = a.timer.state === "RUNNING";
  const paused = a.timer.state === "PAUSED";
  const act = (k: ActivityAction) => () => onAction(k, a);

  const menu: MenuItem[] = [
    ...(open ? [{ label: "Mark as completed", onSelect: act("complete"), icon: <CheckIcon size={16} /> }] : []),
    { label: "Edit", onSelect: act("edit") },
    { label: a.startTime === null ? "Set a time" : "Move to another time", onSelect: act("move") },
    { label: "Time entries", onSelect: act("time"), icon: <ClockIcon size={16} /> },
    ...(open ? [{ label: "Skip", onSelect: act("skip") }, { label: "Cancel activity", onSelect: act("cancel") }] : []),
    ...(!open ? [{ label: "Reopen", onSelect: act("reopen") }] : []),
    { label: "Delete from this day", onSelect: act("delete"), danger: true },
  ];

  return (
    <article
      aria-label={`${a.title}, ${formatRange(a.startTime, a.endTime, timeFormat)}`}
      aria-current={isCurrent ? "time" : undefined}
      className={cn(
        "rounded-2xl border border-l-4 border-neutral-200/80 bg-white p-3.5 shadow-(--shadow-card) transition-shadow hover:shadow-(--shadow-pop) sm:p-4 dark:border-neutral-800 dark:bg-neutral-900",
        STATUS_STYLE[a.status],
        isCurrent && "ring-2 ring-primary-500/50",
        (a.status === "CANCELLED" || a.status === "SKIPPED") && "opacity-75",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cn("flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-neutral-50", a.status === "CANCELLED" && "line-through", a.status === "COMPLETED" && "text-green-800 dark:text-green-300")}>
              {a.status === "COMPLETED" && <DoneIcon size={16} className="text-green-600" />}
              {a.title}
            </h3>
            <ActivityStatusBadge status={a.status} paused={paused} />
            {isCurrent && <span className="rounded-full bg-primary-600 px-2 py-0.5 text-xs font-semibold text-white">Now</span>}
          </div>
          {a.startTime === null ? (
            <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
              No set time ·{" "}
              <button type="button" onClick={act("move")} className="font-medium text-primary-700 hover:underline dark:text-primary-400">
                Add time
              </button>
            </p>
          ) : (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">
              <ClockIcon size={14} className="text-primary-500" />
              {formatRange(a.startTime, a.endTime, timeFormat)}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
            <CategoryDot color={a.category.color} label={a.category.name} />
            <span>Planned {formatMinutes(a.plannedMinutes)}</span>
            <span className={cn(running && "font-semibold text-primary-700 dark:text-primary-300")}>
              {running ? <span className="tabular-nums">Tracking {formatClock(liveSeconds)}</span> : `Actual ${formatDuration(liveSeconds)}`}
            </span>
          </div>
          {a.skipReason && <p className="mt-1 text-xs text-neutral-500">Reason: {a.skipReason}</p>}
          {a.notes && <p className="mt-1.5 whitespace-pre-line text-sm text-neutral-600 dark:text-neutral-400">{a.notes}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {a.status === "PENDING" && (
            <Button size="sm" variant="secondary" onClick={act("start")} disabled={busy} aria-label={`Start ${a.title}`}>
              <PlayIcon size={14} /> <span className="hidden sm:inline">Start</span>
            </Button>
          )}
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
          {a.status === "PENDING" && (
            <Button size="sm" onClick={act("complete")} disabled={busy} aria-label={`Complete ${a.title}`} title="Mark as completed">
              <CheckIcon size={14} /> <span className="hidden sm:inline">Done</span>
            </Button>
          )}
          <Menu label={`More actions for ${a.title}`} trigger={<MoreIcon />} items={menu} />
        </div>
      </div>
    </article>
  );
}
