"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { liveSeconds, useActiveTimer } from "@/components/providers/active-timer-provider";
import { Button } from "@/components/ui/button";
import { PauseIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { timerService } from "@/services/timer.service";
import { errorMessage } from "@/utils/errors";
import { formatClock } from "@/utils/time";

/** App-wide strip showing the running timer (hidden on pages that already show it in the timeline). */
export function RunningTimerBanner() {
  const { running, fetchedAt, notifyChanged } = useActiveTimer();
  const pathname = usePathname();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const now = useNow(1000, running !== null);

  if (!running || pathname === "/dashboard" || pathname === "/schedule") return null;

  async function pause() {
    if (!running) return;
    setBusy(true);
    try {
      await timerService.pause(running.id);
      toast.success("Timer paused.");
      notifyChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="status" className="flex items-center gap-3 border-b border-primary-200 bg-primary-50 px-4 py-2 text-sm text-primary-900 lg:px-8 dark:border-primary-900 dark:bg-primary-950/60 dark:text-primary-200">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-primary-600" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">
        Tracking <strong>{running.title}</strong> · <span className="tabular-nums">{formatClock(liveSeconds(running, now, fetchedAt))}</span>
      </span>
      <Link href={`/schedule?date=${running.activityDate}`} className="hidden font-medium underline sm:inline">
        Open
      </Link>
      <Button size="sm" variant="secondary" onClick={() => void pause()} loading={busy}>
        <PauseIcon size={14} /> Pause
      </Button>
    </div>
  );
}
