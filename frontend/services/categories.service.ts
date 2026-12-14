import type { Category } from "@/types/activity";
import { apiRequest } from "./api-client";

export const categoriesService = {
  list: (includeInactive = false) => apiRequest<Category[]>("/categories", { query: { includeInactive } }),
  create: (input: { name: string; color: string }) => apiRequest<Category>("/categories", { method: "POST", body: input }),
  update: (id: string, patch: Partial<{ name: string; color: string; isActive: boolean }>) =>
    apiRequest<Category>(`/categories/${id}`, { method: "PATCH", body: patch }),
};
