"use client";

import { useEffect } from "react";
import { dailyService } from "@/services/daily.service";
import { isTimed } from "@/types/activity";
import { formatTime, minutesNowIn, timeToMinutes, todayIn } from "@/utils/time";
import { useSession } from "./session-provider";

const REFRESH_MS = 15 * 60_000;

/**
 * Optional browser reminders for upcoming activities (spec §13.5). Works while
 * the app is open in a tab; nothing is sent when reminders are off or the
 * browser has not granted permission.
 */
export function ReminderScheduler() {
  const { settings } = useSession();
  const { notificationsEnabled, reminderMinutesBefore, timezone, timeFormat } = settings;

  useEffect(() => {
    if (!notificationsEnabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;

    async function schedule() {
      timers.forEach(clearTimeout);
      timers = [];
      try {
        const view = await dailyService.getDay(todayIn(timezone));
        if (cancelled) return;
        const nowMin = minutesNowIn(timezone);
        const nowSec = new Date().getSeconds();
        for (const a of view.activities.filter(isTimed)) {
          if (a.status !== "PENDING") continue;
          const remindAt = timeToMinutes(a.startTime) - reminderMinutesBefore;
          const delayMs = ((remindAt - nowMin) * 60 - nowSec) * 1000;
          if (delayMs < 0 || delayMs > REFRESH_MS + 60_000) continue;
          timers.push(
            setTimeout(() => {
              new Notification(a.title, {
                body: reminderMinutesBefore > 0 ? `Starts at ${formatTime(a.startTime, timeFormat)}` : "Starting now",
                tag: `activity-${a.id}`,
              });
            }, delayMs),
          );
        }
      } catch {
        // Reminders are best-effort.
      }
    }

    void schedule();
    const interval = setInterval(() => void schedule(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
      timers.forEach(clearTimeout);
    };
  }, [notificationsEnabled, reminderMinutesBefore, timezone, timeFormat]);

  return null;
}
