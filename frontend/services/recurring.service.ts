import type { RecurringActivity, RepeatType } from "@/types/activity";
import { apiRequest } from "./api-client";

export interface RecurringInput {
  title: string;
  categoryId: string;
  /** Omit or null for no set time. */
  startTime?: string | null;
  endTime?: string | null;
  repeatType: RepeatType;
  repeatDays?: number[];
  activeFrom?: string;
  activeUntil?: string | null;
  description?: string | null;
  notes?: string | null;
  confirmOverlap?: boolean;
}

export type ApplyMode = "UPCOMING_UNTOUCHED" | "FUTURE_ONLY";

export const recurringService = {
  list: (includeInactive = false) =>
    apiRequest<RecurringActivity[]>("/recurring-activities", { query: { includeInactive } }),
  create: (input: RecurringInput) => apiRequest<RecurringActivity>("/recurring-activities", { method: "POST", body: input }),
  update: (id: string, patch: Partial<RecurringInput> & { isActive?: boolean; applyTo?: ApplyMode }) =>
    apiRequest<RecurringActivity>(`/recurring-activities/${id}`, { method: "PATCH", body: patch }),
  deactivate: (id: string) => apiRequest<{ ok: true }>(`/recurring-activities/${id}`, { method: "DELETE" }),
  /** Permanent delete (inactive only). Past days stay as one-off activities. */
  removePermanently: (id: string) => apiRequest<{ ok: true }>(`/recurring-activities/${id}/permanent`, { method: "DELETE" }),
};
