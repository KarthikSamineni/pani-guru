import type { ActiveTimer, DailyActivity, TimeSession } from "@/types/activity";
import { apiRequest } from "./api-client";

const timer = (id: string, action: "start" | "pause" | "resume" | "stop") =>
  apiRequest<DailyActivity>(`/daily-activities/${id}/timer/${action}`, { method: "POST" });

export const timerService = {
  start: (id: string) => timer(id, "start"),
  pause: (id: string) => timer(id, "pause"),
  resume: (id: string) => timer(id, "resume"),
  stop: (id: string) => timer(id, "stop"),
  active: () => apiRequest<ActiveTimer>("/time-tracking/active"),
  addManual: (id: string, minutes: number, note?: string) =>
    apiRequest<DailyActivity>(`/daily-activities/${id}/time-entry`, { method: "POST", body: { minutes, note: note ?? null } }),
  sessions: (id: string) => apiRequest<TimeSession[]>(`/daily-activities/${id}/time-sessions`),
  updateSession: (sessionId: string, patch: { minutes?: number; note?: string | null }) =>
    apiRequest<TimeSession>(`/time-sessions/${sessionId}`, { method: "PATCH", body: patch }),
  deleteSession: (sessionId: string) => apiRequest<{ ok: true }>(`/time-sessions/${sessionId}`, { method: "DELETE" }),
};
