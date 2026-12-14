"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { PageLoader } from "@/components/ui/spinner";
import { useSession } from "@/components/providers/session-provider";
import { useAsync } from "@/hooks/use-async";
import { timerService } from "@/services/timer.service";
import type { DailyActivity, TimeSession } from "@/types/activity";
import { errorMessage } from "@/utils/errors";
import { formatDuration, formatInstant } from "@/utils/time";


/** View, correct and add time entries for one activity. */
export function TimeEntriesDialog({ activity, onClose, onChanged }: { activity: DailyActivity; onClose: () => void; onChanged: () => void }) {
  const { settings } = useSession();
  const sessions = useAsync(() => timerService.sessions(activity.id), activity.id);
  const [minutes, setMinutes] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<{ id: string; minutes: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await sessions.reload();
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const total = (sessions.data ?? []).reduce((s, x) => s + x.durationSeconds, 0);

  const add = () => {
    const n = Number(minutes);
    if (!Number.isInteger(n) || n < 1 || n > 1440) return setError("Enter whole minutes between 1 and 1440.");
    void run(async () => {
      await timerService.addManual(activity.id, n, note.trim() || undefined);
      setMinutes("");
      setNote("");
    });
  };

  const label = (s: TimeSession) =>
    s.source === "MANUAL" && s.startedAt === s.endedAt
      ? "Adjustment"
      : `${formatInstant(s.startedAt, settings.timezone, settings.timeFormat)}${s.endedAt ? ` – ${formatInstant(s.endedAt, settings.timezone, settings.timeFormat)}` : " – running"}`;

  return (
    <Dialog open onClose={onClose} title="Time entries" description={activity.title} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="flex flex-col gap-4">
        {error && <Alert tone="error">{error}</Alert>}
        {sessions.loading && !sessions.data ? (
          <PageLoader />
        ) : sessions.error ? (
          <Alert tone="error">{sessions.error}</Alert>
        ) : (sessions.data ?? []).length === 0 ? (
          <p className="text-sm text-neutral-500">No time recorded yet.</p>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {(sessions.data ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{label(s)}</span>
                  <span className="ml-2 text-xs text-neutral-500">{s.source === "MANUAL" ? "Manual" : "Timer"}</span>
                  {s.note && <span className="block text-xs text-neutral-500">{s.note}</span>}
                </span>
                {editing?.id === s.id ? (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(editing.minutes);
                      if (!Number.isInteger(n) || n < 0 || n > 1440) return setError("Enter whole minutes between 0 and 1440.");
                      void run(async () => {
                        await timerService.updateSession(s.id, { minutes: n });
                        setEditing(null);
                      });
                    }}
                  >
                    <label className="sr-only" htmlFor={`m-${s.id}`}>Minutes</label>
                    <input
                      id={`m-${s.id}`}
                      type="number"
                      min={0}
                      max={1440}
                      value={editing.minutes}
                      onChange={(e) => setEditing({ id: s.id, minutes: e.target.value })}
                      className="h-8 w-20 rounded-md border border-neutral-300 px-2 dark:border-neutral-700 dark:bg-neutral-900"
                    />
                    <Button size="sm" type="submit" loading={busy}>Save</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                  </form>
                ) : (
                  <>
                    <span className="tabular-nums">{s.endedAt ? formatDuration(s.durationSeconds) : "Running"}</span>
                    {s.endedAt && (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => setEditing({ id: s.id, minutes: String(Math.round(s.durationSeconds / 60)) })}>
                          Edit
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-600 dark:text-red-400" disabled={busy} onClick={() => void run(() => timerService.deleteSession(s.id))}>
                          Delete
                        </Button>
                      </>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm">
          Total recorded: <strong className="tabular-nums">{formatDuration(total)}</strong>
        </p>
        <form
          className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
          noValidate
        >
          <p className="text-sm font-medium">Add time manually</p>
          <div className="grid grid-cols-[8rem_1fr] gap-3">
            <TextField label="Minutes" type="number" inputMode="numeric" min={1} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </div>
          <Button type="submit" variant="secondary" loading={busy} className="self-start">Add time</Button>
        </form>
      </div>
    </Dialog>
  );
}
