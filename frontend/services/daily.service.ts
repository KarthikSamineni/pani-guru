import type { Paginated } from "@/types/api";
import type { ActivityStatus, DailyActivity, DayView } from "@/types/activity";
import { apiRequest } from "./api-client";

export interface DailyInput {
  title: string;
  categoryId: string;
  activityDate: string;
  /** Omit or null for no set time. */
  startTime?: string | null;
  endTime?: string | null;
  description?: string | null;
  notes?: string | null;
  confirmOverlap?: boolean;
}

export interface SearchParams {
  q?: string;
  categoryId?: string;
  status?: ActivityStatus;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export const dailyService = {
  getDay: (date: string) => apiRequest<DayView>("/daily-activities", { query: { date } }),
  create: (input: DailyInput) => apiRequest<DailyActivity>("/daily-activities", { method: "POST", body: input }),
  update: (id: string, patch: Partial<Omit<DailyInput, "activityDate">>) =>
    apiRequest<DailyActivity>(`/daily-activities/${id}`, { method: "PATCH", body: patch }),
  remove: (id: string) => apiRequest<{ ok: true }>(`/daily-activities/${id}`, { method: "DELETE" }),
  complete: (id: string, actualMinutes?: number) =>
    apiRequest<DailyActivity>(`/daily-activities/${id}/complete`, { method: "PATCH", body: actualMinutes === undefined ? {} : { actualMinutes } }),
  skip: (id: string, reason?: string) =>
    apiRequest<DailyActivity>(`/daily-activities/${id}/skip`, { method: "PATCH", body: { reason: reason ?? null } }),
  cancel: (id: string) => apiRequest<DailyActivity>(`/daily-activities/${id}/cancel`, { method: "PATCH", body: {} }),
  reopen: (id: string) => apiRequest<DailyActivity>(`/daily-activities/${id}/reopen`, { method: "PATCH", body: {} }),
  /** Adds missing / restores removed regular activities on a date (today or later). */
  loadRegular: (date: string) =>
    apiRequest<{ added: number; restored: number }>("/daily-activities/load-regular", { method: "POST", body: { date } }),
  search: (params: SearchParams) =>
    apiRequest<Paginated<DailyActivity>>("/daily-activities/search", { query: { ...params } }),
};
