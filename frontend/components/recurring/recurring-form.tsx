"use client";

import { useState } from "react";
import { CategorySelector } from "@/components/activities/category-selector";
import { isOverlapDetails, OverlapWarning } from "@/components/activities/overlap-warning";
import { RepeatFields } from "@/components/activities/repeat-fields";
import { TimeRangeFields, timeRangeError } from "@/components/activities/time-range-fields";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DateField } from "@/components/ui/date-field";
import { TextAreaField, TextField } from "@/components/ui/field";
import { ApiError } from "@/services/api-client";
import { recurringService, type ApplyMode } from "@/services/recurring.service";
import type { Category, OverlapDetails, RecurringActivity, RepeatType } from "@/types/activity";
import { errorMessage } from "@/utils/errors";
import { todayIn } from "@/utils/time";

interface Props {
  existing: RecurringActivity | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Create or edit a regular (recurring) activity. */
export function RecurringForm({ existing, categories, onClose, onSaved }: Props) {
  const { settings } = useSession();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [categoryId, setCategoryId] = useState(existing?.category.id ?? categories.find((c) => c.isActive)?.id ?? "");
  const [startTime, setStart] = useState(existing?.startTime ?? "");
  const [endTime, setEnd] = useState(existing?.endTime ?? "");
  const [repeatType, setRepeatType] = useState<RepeatType>(existing?.repeatType ?? "DAILY");
  const [repeatDays, setRepeatDays] = useState<number[]>(existing?.repeatDays ?? []);
  const [activeFrom, setActiveFrom] = useState(existing?.activeFrom ?? todayIn(settings.timezone));
  const [activeUntil, setActiveUntil] = useState(existing?.activeUntil ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [applyTo, setApplyTo] = useState<ApplyMode>("UPCOMING_UNTOUCHED");
  const [overlap, setOverlap] = useState<OverlapDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const usable = categories.filter((c) => c.isActive || c.id === existing?.category.id);

  async function save(confirmOverlap: boolean) {
    if (saving) return;
    if (!title.trim()) return setError("Activity name is required.");
    if (!categoryId) return setError("Choose a category.");
    const timeError = timeRangeError(startTime, endTime);
    if (timeError) return setError(timeError);
    if (repeatType === "CUSTOM" && repeatDays.length === 0) return setError("Pick at least one day.");
    if (activeUntil && activeUntil < activeFrom) return setError("“Active until” must be on or after “Active from”.");
    setSaving(true);
    setError(null);
    const body = {
      title, categoryId, startTime: startTime || null, endTime: endTime || null, repeatType,
      repeatDays: repeatType === "CUSTOM" ? repeatDays : [],
      activeFrom, activeUntil: activeUntil || null, description, notes, confirmOverlap,
    };
    try {
      if (existing) {
        await recurringService.update(existing.id, { ...body, applyTo });
        onSaved("Regular activity updated.");
      } else {
        await recurringService.create(body);
        onSaved("Added to your regular schedule. It now appears on every matching day.");
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === "OVERLAP" && isOverlapDetails(err.details)) setOverlap(err.details);
      else setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={existing ? "Edit regular activity" : "Add regular activity"}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          {overlap ? (
            <Button onClick={() => void save(true)} loading={saving}>Save anyway</Button>
          ) : (
            <Button type="submit" form="recurring-form" loading={saving}>Save</Button>
          )}
        </>
      }
    >
      <form id="recurring-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(false); }} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        {overlap && <OverlapWarning details={overlap} format={settings.timeFormat} />}
        <TextField label="Activity name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required autoFocus />
        <CategorySelector categories={usable} value={categoryId} onChange={setCategoryId} />
        <TimeRangeFields start={startTime} end={endTime} onChange={(s, e) => { setStart(s); setEnd(e); setOverlap(null); }} />
        <RepeatFields repeatType={repeatType} repeatDays={repeatDays} onChange={(t, d) => { setRepeatType(t); setRepeatDays(d); setOverlap(null); }} />
        <div className="grid grid-cols-2 gap-3">
          <DateField label="Active from" value={activeFrom} onChange={setActiveFrom} />
          <DateField optional label="Active until (optional)" value={activeUntil} onChange={setActiveUntil} min={activeFrom} placeholder="No end date" />
        </div>
        <TextAreaField label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} />
        <TextAreaField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={5000} />
        {existing && (
          <fieldset className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
            <legend className="px-1 text-sm font-medium">Apply changes to</legend>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="applyTo" checked={applyTo === "UPCOMING_UNTOUCHED"} onChange={() => setApplyTo("UPCOMING_UNTOUCHED")} className="mt-0.5 accent-primary-600" />
              <span>
                <span className="font-medium">Upcoming days you haven’t changed</span> (recommended)
                <span className="block text-xs text-neutral-500">Completed, skipped, edited or past days are never changed.</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="applyTo" checked={applyTo === "FUTURE_ONLY"} onChange={() => setApplyTo("FUTURE_ONLY")} className="mt-0.5 accent-primary-600" />
              <span>
                <span className="font-medium">Only days not yet scheduled</span>
                <span className="block text-xs text-neutral-500">Days already on your schedule keep their current details.</span>
              </span>
            </label>
          </fieldset>
        )}
      </form>
    </Dialog>
  );
}
