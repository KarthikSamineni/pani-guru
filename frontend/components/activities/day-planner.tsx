"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { liveSeconds, useActiveTimer } from "@/components/providers/active-timer-provider";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { CalendarPlusIcon, PlusIcon, RepeatIcon } from "@/components/ui/icons";
import { WeekCard } from "@/components/dashboard/week-card";
import { PageLoader } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { TimeEntriesDialog } from "@/components/timer/time-entries-dialog";
import { useAsync } from "@/hooks/use-async";
import { useCategories } from "@/hooks/use-categories";
import { useNow } from "@/hooks/use-now";
import { useSelectedDate } from "@/hooks/use-selected-date";
import { ApiError } from "@/services/api-client";
import { dailyService } from "@/services/daily.service";
import { timerService } from "@/services/timer.service";
import { isTimed, type DailyActivity } from "@/types/activity";
import { errorMessage } from "@/utils/errors";
import { formatRange, minutesNowIn, timeToMinutes } from "@/utils/time";
import type { ActivityAction } from "./activity-card";
import { ActivityForm, type ActivityFormMode } from "./activity-form";
import { ActivityTimeline } from "./activity-timeline";
import { DailyProgressCard } from "./daily-progress-card";
import { DateSelector } from "./date-selector";
import { CompleteDialog, SkipDialog, StopDialog } from "./status-dialogs";

type DialogState =
  | { kind: "form"; mode: ActivityFormMode }
  | { kind: "complete" | "skip" | "stop" | "delete" | "time"; activity: DailyActivity }
  | null;

/**
 * The day view used by the dashboard and the schedule page: date navigation,
 * progress, timeline and every activity action. All rules live in the API;
 * this component only calls it and shows the result.
 */
export function DayPlanner({ variant }: { variant: "dashboard" | "schedule" }) {
  const { settings } = useSession();
  const toast = useToast();
  const timer = useActiveTimer();
  const { date, today, setDate } = useSelectedDate();
  const categories = useCategories();
  const day = useAsync(() => dailyService.getDay(date), date);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchedAt = day.fetchedAt;
  const anyRunning = [...(day.data?.activities ?? []), ...(day.data?.carryOver ?? [])].some((a) => a.timer.state === "RUNNING");
  const nowMs = useNow(anyRunning ? 1000 : 30_000);

  // Reload when a timer changes elsewhere (e.g. the banner).
  const { version } = timer;
  const { reload } = day;
  useEffect(() => {
    if (version > 0) void reload();
  }, [version, reload]);

  const close = () => setDialog(null);
  const afterChange = (message?: string) => {
    if (message) toast.success(message);
    setDialog(null);
    timer.notifyChanged();
    void day.reload();
  };

  async function quick(id: string, fn: () => Promise<unknown>, message?: string) {
    if (busyId) return;
    setBusyId(id);
    try {
      await fn();
      afterChange(message);
    } catch (err) {
      toast.error(err instanceof ApiError && err.code === "TIMER_RUNNING" ? err.message : errorMessage(err));
      void day.reload();
    } finally {
      setBusyId(null);
    }
  }

  function onAction(action: ActivityAction, a: DailyActivity) {
    switch (action) {
      case "start":
        return void quick(a.id, () => timerService.start(a.id), `Started “${a.title}”.`);
      case "pause":
        return void quick(a.id, () => timerService.pause(a.id), "Timer paused.");
      case "resume":
        return void quick(a.id, () => timerService.resume(a.id), "Timer resumed.");
      case "reopen":
        return void quick(a.id, () => dailyService.reopen(a.id), "Activity reopened.");
      case "cancel":
        return void quick(a.id, () => dailyService.cancel(a.id), "Activity cancelled.");
      case "edit":
      case "move":
        return setDialog({ kind: "form", mode: { kind: action, activity: a } });
      case "stop":
      case "complete":
      case "skip":
      case "delete":
      case "time":
        return setDialog({ kind: action, activity: a });
    }
  }

  const v = day.data;
  const nowMinutes = v && date === v.today ? minutesNowIn(settings.timezone, new Date(nowMs)) : null;
  const liveTotal = (v?.activities ?? []).reduce((s, a) => s + liveSeconds(a, nowMs, fetchedAt), 0);
  // Carry-over time is counted on the previous day, so it stays out of liveTotal.
  const current = [...(v?.activities ?? []), ...(v?.carryOver ?? [])].find((a) => a.timer.state === "RUNNING");
  const viewToday = v?.today ?? today;
  // Upcoming: pending timed activities still ahead (all of them on a future date, none on a past one).
  const upcoming =
    v && date >= viewToday
      ? v.activities.filter(isTimed).filter((a) => a.status === "PENDING" && (nowMinutes === null || timeToMinutes(a.startTime) >= nowMinutes)).slice(0, 4)
      : [];
  const [loading, setLoading] = useState(false);

  async function loadRegular() {
    setLoading(true);
    try {
      const { added, restored } = await dailyService.loadRegular(date);
      const n = added + restored;
      if (n === 0) toast.info("Everything from your regular schedule is already on this day.");
      else toast.success(`Loaded ${n} regular ${n === 1 ? "activity" : "activities"}.`);
      if (n > 0) void day.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const timeline = v && (
    <section aria-label="Schedule">
      {v.activities.length === 0 && v.carryOver.length === 0 ? (
        <EmptyState
          title="Nothing planned for this day"
          description="Add a one-time activity, load your regular schedule, or set it up once so it appears every day."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setDialog({ kind: "form", mode: { kind: "create", date } })}>
                <PlusIcon size={16} /> Add activity
              </Button>
              <Link
                href="/activities/recurring"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-neutral-700 dark:bg-neutral-900"
              >
                <RepeatIcon size={16} /> Regular schedule
              </Link>
            </div>
          }
        />
      ) : (
        <ActivityTimeline
          activities={v.activities}
          carryOver={v.carryOver}
          onOpenDay={setDate}
          timeFormat={settings.timeFormat}
          nowMs={nowMs}
          fetchedAt={fetchedAt}
          nowMinutes={nowMinutes}
          busyId={busyId}
          showGaps={variant === "schedule"}
          onAction={onAction}
          onAddAt={(startTime, endTime) => setDialog({ kind: "form", mode: { kind: "create", date, startTime, endTime } })}
        />
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateSelector date={date} today={v?.today ?? today} onChange={setDate} />
        <div className="flex flex-wrap gap-2">
          {date >= viewToday && (
            <Button variant="secondary" onClick={() => void loadRegular()} loading={loading} title="Add your regular activities to this day (also brings back ones you removed)">
              {!loading && <CalendarPlusIcon size={16} />} Load regular activities
            </Button>
          )}
          <Button onClick={() => setDialog({ kind: "form", mode: { kind: "create", date } })}>
            <PlusIcon size={16} /> Add activity
          </Button>
        </div>
      </div>

      {day.error && !v && (
        <Alert tone="error">
          {day.error}{" "}
          <button type="button" className="underline" onClick={() => void day.reload()}>Try again</button>
        </Alert>
      )}
      {!v && !day.error && <PageLoader label="Loading schedule…" />}

      {v && (
        <>
          {day.error && <Alert tone="error">{day.error}</Alert>}
          <DailyProgressCard summary={v.summary} liveActualSeconds={liveTotal} compact={variant === "schedule"} />
          {variant === "dashboard" ? (
            <div className="grid items-start gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2">{timeline}</div>
              <aside className="flex flex-col gap-5" aria-label="Overview">
                {current && (
                  <Card className="border-primary-200 bg-linear-to-br from-primary-600 to-primary-500 p-5 text-white dark:border-primary-800">
                    <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Doing now</p>
                    <p className="mt-1 text-lg font-semibold">{current.title}</p>
                    <p className="text-sm text-white/85">{formatRange(current.startTime, current.endTime, settings.timeFormat)}</p>
                  </Card>
                )}
                <Card className="p-5">
                  <h2 className="mb-3 text-sm font-semibold">Upcoming</h2>
                  {upcoming.length === 0 ? (
                    <p className="text-sm text-neutral-500">{date < viewToday ? "This day is over." : "Nothing else scheduled. 🎉"}</p>
                  ) : (
                    <ul className="flex flex-col gap-2.5">
                      {upcoming.map((a) => (
                        <li key={a.id} className="flex items-center gap-3">
                          <span aria-hidden="true" className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: a.category.color }} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{a.title}</p>
                            <p className="text-xs text-neutral-500">{formatRange(a.startTime, a.endTime, settings.timeFormat)}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
                <WeekCard today={viewToday} refreshKey={fetchedAt} />
              </aside>
            </div>
          ) : (
            timeline
          )}
        </>
      )}

      {dialog?.kind === "form" && categories.data && (
        <ActivityForm mode={dialog.mode} categories={categories.data} onClose={close} onSaved={afterChange} />
      )}
      {dialog?.kind === "complete" && <CompleteDialog activity={dialog.activity} onClose={close} onDone={afterChange} />}
      {dialog?.kind === "skip" && <SkipDialog activity={dialog.activity} onClose={close} onDone={afterChange} />}
      {dialog?.kind === "stop" && (
        <StopDialog
          activity={dialog.activity}
          onClose={close}
          onDone={afterChange}
          onComplete={() => setDialog({ kind: "complete", activity: dialog.activity })}
        />
      )}
      {dialog?.kind === "time" && (
        <TimeEntriesDialog activity={dialog.activity} onClose={close} onChanged={() => { timer.notifyChanged(); void day.reload(); }} />
      )}
      <ConfirmationDialog
        open={dialog?.kind === "delete"}
        title="Delete from this day?"
        message={
          dialog?.kind === "delete" ? (
            <>
              “{dialog.activity.title}” will be removed from this day only.
              {dialog.activity.recurringActivityId ? " Your regular schedule and other days are not affected." : ""}
            </>
          ) : null
        }
        confirmLabel="Delete"
        tone="danger"
        loading={busyId !== null}
        onCancel={close}
        onConfirm={() => {
          if (dialog?.kind === "delete") void quick(dialog.activity.id, () => dailyService.remove(dialog.activity.id), "Activity deleted from this day.");
        }}
      />
    </div>
  );
}
