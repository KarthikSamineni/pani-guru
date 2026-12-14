"use client";

import { useState } from "react";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { ApiError } from "@/services/api-client";
import { dailyService } from "@/services/daily.service";
import { recurringService } from "@/services/recurring.service";
import type { Category, DailyActivity, OverlapDetails, RepeatType } from "@/types/activity";
import { errorMessage } from "@/utils/errors";
import { CategorySelector } from "./category-selector";
import { isOverlapDetails, OverlapWarning } from "./overlap-warning";
import { TimeRangeFields, timeRangeError } from "./time-range-fields";
import { RepeatFields } from "./repeat-fields";

export type ActivityFormMode =
  | { kind: "create"; date: string; startTime?: string; endTime?: string }
  | { kind: "edit"; activity: DailyActivity }
  | { kind: "move"; activity: DailyActivity };

interface Props {
  mode: ActivityFormMode;
  categories: Category[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

/**
 * Add a one-time activity (optionally make it repeat), edit one, or move it to
 * another time. Edits and moves apply to this date only.
 */
export function ActivityForm({ mode, categories, onClose, onSaved }: Props) {
  const { settings } = useSession();
  const existing = mode.kind === "create" ? null : mode.activity;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [categoryId, setCategoryId] = useState(existing?.category.id ?? categories.find((c) => c.isActive)?.id ?? "");
  const [startTime, setStart] = useState(existing?.startTime ?? (mode.kind === "create" ? mode.startTime : undefined) ?? "");
  const [endTime, setEnd] = useState(existing?.endTime ?? (mode.kind === "create" ? mode.endTime : undefined) ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [repeat, setRepeat] = useState(false);
  const [repeatType, setRepeatType] = useState<RepeatType>("DAILY");
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [overlap, setOverlap] = useState<OverlapDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const untimed = existing !== null && existing.startTime === null;
  const title_ = mode.kind === "create" ? "Add activity" : mode.kind === "move" ? (untimed ? "Set a time" : "Move activity") : "Edit activity";
  const usable = categories.filter((c) => c.isActive || c.id === existing?.category.id);

  async function save(confirmOverlap: boolean) {
    if (saving) return;
    if (!title.trim()) return setError("Activity name is required.");
    if (!categoryId) return setError("Choose a category.");
    const timeError = timeRangeError(startTime, endTime);
    if (timeError) return setError(timeError);
    if (mode.kind === "move" && !startTime) return setError("Choose a start and end time.");
    if (repeat && repeatType === "CUSTOM" && repeatDays.length === 0) return setError("Pick at least one day.");
    setSaving(true);
    setError(null);
    try {
      const times = { startTime: startTime || null, endTime: endTime || null };
      if (mode.kind === "create" && repeat) {
        await recurringService.create({
          title, categoryId, ...times, repeatType, repeatDays,
          activeFrom: mode.date, description, notes, confirmOverlap,
        });
        onSaved("Added to your regular schedule.");
      } else if (mode.kind === "create") {
        await dailyService.create({ title, categoryId, activityDate: mode.date, ...times, description, notes, confirmOverlap });
        onSaved("Activity added.");
      } else if (mode.kind === "move") {
        await dailyService.update(mode.activity.id, { ...times, confirmOverlap });
        onSaved(untimed ? "Time set for this day." : "Activity moved for this day.");
      } else {
        await dailyService.update(mode.activity.id, { title, categoryId, ...times, description, notes, confirmOverlap });
        onSaved("Changes saved for this day.");
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === "OVERLAP" && isOverlapDetails(err.details)) {
        setOverlap(err.details);
      } else {
        setError(errorMessage(err));
      }
      setSaving(false);
    }
  }

  const onlyTimes = mode.kind === "move";

  return (
    <Dialog
      open
      onClose={onClose}
      title={title_}
      description={
        mode.kind === "create" ? undefined : existing?.recurringActivityId ? "Changes apply to this day only. Your regular schedule stays the same." : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          {overlap ? (
            <Button onClick={() => void save(true)} loading={saving}>
              Save anyway
            </Button>
          ) : (
            <Button type="submit" form="activity-form" loading={saving}>
              {mode.kind === "move" ? (untimed ? "Set time" : "Move") : "Save"}
            </Button>
          )}
        </>
      }
    >
      <form
        id="activity-form"
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save(false);
        }}
        noValidate
      >
        {error && <Alert tone="error">{error}</Alert>}
        {overlap && <OverlapWarning details={overlap} format={settings.timeFormat} date={mode.kind === "create" ? mode.date : mode.activity.activityDate} />}
        {!onlyTimes && (
          <>
            <TextField label="Activity name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required autoFocus />
            <CategorySelector categories={usable} value={categoryId} onChange={setCategoryId} />
          </>
        )}
        <TimeRangeFields
          start={startTime}
          end={endTime}
          onChange={(s, e) => {
            setStart(s);
            setEnd(e);
            setOverlap(null);
          }}
        />
        {!onlyTimes && (
          <>
            <TextAreaField label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} />
            <TextAreaField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={5000} />
          </>
        )}
        {mode.kind === "create" && (
          <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-4 w-4 accent-primary-600" />
              Repeat this activity (add to regular schedule)
            </label>
            {repeat && (
              <RepeatFields
                repeatType={repeatType}
                repeatDays={repeatDays}
                onChange={(t, d) => {
                  setRepeatType(t);
                  setRepeatDays(d);
                }}
              />
            )}
          </div>
        )}
      </form>
    </Dialog>
  );
}
