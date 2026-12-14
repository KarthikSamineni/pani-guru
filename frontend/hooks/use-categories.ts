"use client";

import { categoriesService } from "@/services/categories.service";
import { useAsync } from "./use-async";

/** All categories (active and inactive), for selectors. */
export function useCategories() {
  return useAsync(() => categoriesService.list(true), "categories");
}
