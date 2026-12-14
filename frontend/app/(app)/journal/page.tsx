"use client";

import { Suspense, useState } from "react";
import { DateSelector } from "@/components/activities/date-selector";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { PageLoader } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { useAsync } from "@/hooks/use-async";
import { useSelectedDate } from "@/hooks/use-selected-date";
import { journalService, type JournalFields } from "@/services/journal.service";
import type { Journal } from "@/types/activity";
import { cn } from "@/utils/cn";
import { errorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/time";
import { useSession } from "@/components/providers/session-provider";

const MOODS = ["Great", "Good", "Calm", "Okay", "Tired", "Stressed", "Low"];

function Rating({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${label}: ${n} of 5`}
            onClick={() => onChange(value === n ? null : n)}
            className={cn(
              "h-10 w-10 rounded-lg border text-sm font-medium",
              value === n
                ? "border-primary-600 bg-primary-600 text-white"
                : "border-neutral-300 bg-white hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function JournalForm({ date, initial, onSaved }: { date: string; initial: Journal | null; onSaved: (j: Journal) => void }) {
  const { settings } = useSession();
  const toast = useToast();
  const [f, setF] = useState<JournalFields>({
    wentWell: initial?.wentWell ?? "",
    improvements: initial?.improvements ?? "",
    reminders: initial?.reminders ?? "",
    tomorrowPriorities: initial?.tomorrowPriorities ?? "",
    dailyRating: initial?.dailyRating ?? null,
    energyLevel: initial?.energyLevel ?? null,
    mood: initial?.mood ?? "",
    overallSatisfaction: initial?.overallSatisfaction ?? null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof JournalFields>(k: K, v: JournalFields[K]) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const saved = initial ? await journalService.update(date, f) : await journalService.create(date, f);
      toast.success("Journal saved.");
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
      {error && <Alert tone="error">{error}</Alert>}
      <Card className="flex flex-col gap-4 p-4">
        <TextAreaField label="What went well today?" value={f.wentWell ?? ""} onChange={(e) => set("wentWell", e.target.value)} rows={3} maxLength={5000} />
        <TextAreaField label="What could I improve?" value={f.improvements ?? ""} onChange={(e) => set("improvements", e.target.value)} rows={3} maxLength={5000} />
        <TextAreaField label="Important things to remember" value={f.reminders ?? ""} onChange={(e) => set("reminders", e.target.value)} rows={2} maxLength={5000} />
        <TextAreaField label="Tomorrow’s priorities" value={f.tomorrowPriorities ?? ""} onChange={(e) => set("tomorrowPriorities", e.target.value)} rows={3} maxLength={5000} />
      </Card>
      <Card className="grid gap-5 p-4 sm:grid-cols-2">
        <Rating label="Rate your day" value={f.dailyRating} onChange={(v) => set("dailyRating", v)} />
        <Rating label="Energy level" value={f.energyLevel} onChange={(v) => set("energyLevel", v)} />
        <Rating label="Overall satisfaction" value={f.overallSatisfaction} onChange={(v) => set("overallSatisfaction", v)} />
        <SelectField label="Mood (optional)" value={f.mood ?? ""} onChange={(e) => set("mood", e.target.value)}>
          <option value="">Not set</option>
          {MOODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </SelectField>
      </Card>
      <div className="flex items-center gap-3">
        <Button type="submit" loading={saving}>Save journal</Button>
        {initial && <span className="text-xs text-neutral-500">Last saved {formatDateTime(initial.updatedAt, settings.timezone, settings.timeFormat)}</span>}
      </div>
    </form>
  );
}

function JournalView() {
  const { date, today, setDate } = useSelectedDate();
  const journal = useAsync(() => journalService.get(date), `journal-${date}`);
  return (
    <div className="flex flex-col gap-5">
      <DateSelector date={date} today={today} onChange={setDate} />
      {journal.error && <Alert tone="error">{journal.error}</Alert>}
      {journal.loading ? (
        <PageLoader />
      ) : (
        <JournalForm key={`${date}-${journal.data?.id ?? "new"}`} date={date} initial={journal.data ?? null} onSaved={(j) => journal.setData(() => j)} />
      )}
    </div>
  );
}

export default function JournalPage() {
  return (
    <>
      <PageHeader title="Daily journal" description="A short reflection and rating for each day. Everything here is optional." />
      <Suspense fallback={<PageLoader />}>
        <JournalView />
      </Suspense>
    </>
  );
}
