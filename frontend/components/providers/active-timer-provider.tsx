"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAsync } from "@/hooks/use-async";
import { timerService } from "@/services/timer.service";
import type { DailyActivity } from "@/types/activity";

interface ActiveTimerApi {
  /** The activity whose timer is running, if any. */
  running: DailyActivity | null;
  /** Client time when `running` was fetched (for live counting). */
  fetchedAt: number;
  /** Bumped after any timer/status change so pages showing activities can reload. */
  version: number;
  notifyChanged: () => void;
}

const Ctx = createContext<ActiveTimerApi | null>(null);

/** Keeps the running timer in sync across pages. State always comes from the server. */
export function ActiveTimerProvider({ children }: { children: React.ReactNode }) {
  const [version, setVersion] = useState(0);
  const active = useAsync(() => timerService.active(), `active-${version}`);
  const { reload } = active;

  useEffect(() => {
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  const notifyChanged = useCallback(() => setVersion((v) => v + 1), []);
  const activity = active.data?.activity ?? null;
  const running = activity && activity.timer.state === "RUNNING" ? activity : null;

  const value = useMemo(
    () => ({ running, fetchedAt: active.fetchedAt, version, notifyChanged }),
    [running, active.fetchedAt, version, notifyChanged],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useActiveTimer(): ActiveTimerApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useActiveTimer must be used inside ActiveTimerProvider");
  return ctx;
}

/**
 * Live total seconds: the server's figure at fetch time plus the time elapsed
 * on this device since then (only while running). Timestamps themselves are
 * always set by the server, so refreshes never reset anything.
 */
export function liveSeconds(a: DailyActivity, nowMs: number, fetchedAtMs: number): number {
  if (a.timer.state !== "RUNNING") return a.actualSeconds;
  return a.actualSeconds + Math.max(0, Math.floor((nowMs - fetchedAtMs) / 1000));
}
