import type { Journal } from "@/types/activity";
import { apiRequest } from "./api-client";

export type JournalFields = Omit<Journal, "id" | "journalDate" | "updatedAt">;

export const journalService = {
  get: (date: string) => apiRequest<Journal | null>(`/journals/${date}`),
  create: (date: string, fields: Partial<JournalFields>) =>
    apiRequest<Journal>("/journals", { method: "POST", body: { journalDate: date, ...fields } }),
  update: (date: string, fields: Partial<JournalFields>) =>
    apiRequest<Journal>(`/journals/${date}`, { method: "PATCH", body: fields }),
};
