import type { Settings } from "@/types/user";
import { apiRequest } from "./api-client";

export const settingsService = {
  get: () => apiRequest<Settings>("/settings"),
  update: (patch: Partial<Omit<Settings, "email">>) =>
    apiRequest<Settings>("/settings", { method: "PATCH", body: patch }),
};
