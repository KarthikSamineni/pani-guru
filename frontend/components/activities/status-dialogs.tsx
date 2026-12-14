"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { dailyService } from "@/services/daily.service";
import { timerService } from "@/services/timer.service";
import type { DailyActivity } from "@/types/activity";
import { errorMessage } from "@/utils/errors";
import { formatDuration } from "@/utils/time";

interface Base {
  activity: DailyActivity;
  onClose: () => void;
  onDone: (message: string) => void;
}

/** Mark complete, with an optional correction of the actual time. */
export function CompleteDialog({ activity, onClose, onDone }: Base) {
  const tracked = Math.round(activity.actualSeconds / 60);
  const [minutes, setMinutes] = useState(String(tracked));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const n = Number(minutes);
    if (!Number.isInteger(n) || n < 0 || n > 1440) return setError("Enter whole minutes between 0 and 1440.");
    setSaving(true);
    try {
      await dailyService.complete(activity.id, n === tracked ? undefined : n);
      onDone(`“${activity.title}” completed.`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Mark as completed"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="complete-form" loading={saving}>Complete</Button>
        </>
      }
    >
      <form id="complete-form" onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-3" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <p className="text-sm text-neutral-600 dark:text-neutral-300">
          {activity.title}. Tracked so far: <strong>{formatDuration(activity.actualSeconds)}</strong>.
        </p>
        <TextField
          label="Actual time spent (minutes)"
          type="number"
          inputMode="numeric"
          min={0}
          max={1440}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          hint="Change this if you forgot to use the timer. The adjustment is recorded."
          autoFocus
        />
      </form>
    </Dialog>
  );
}

export function SkipDialog({ activity, onClose, onDone }: Base) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    try {
      await dailyService.skip(activity.id, reason.trim() || undefined);
      onDone(`“${activity.title}” skipped.`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Skip activity"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="skip-form" loading={saving}>Skip</Button>
        </>
      }
    >
      <form id="skip-form" onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-3" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <p className="text-sm text-neutral-600 dark:text-neutral-300">Skipped activities don’t count as completed.</p>
        <TextField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} autoFocus />
      </form>
    </Dialog>
  );
}

/** Stopping a timer: offer to complete, or just stop. */
export function StopDialog({ activity, onClose, onDone, onComplete }: Base & { onComplete: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function justStop() {
    setSaving(true);
    try {
      await timerService.stop(activity.id);
      onDone("Timer stopped.");
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Stop timer"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => void justStop()} loading={saving}>Just stop</Button>
          <Button onClick={onComplete} disabled={saving}>Mark as completed</Button>
        </>
      }
    >
      {error && <Alert tone="error" className="mb-3">{error}</Alert>}
      <p className="text-sm text-neutral-600 dark:text-neutral-300">Are you done with “{activity.title}”?</p>
    </Dialog>
  );
}
