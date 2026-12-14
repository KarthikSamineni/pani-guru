"use client";

import { SelectField } from "@/components/ui/field";
import type { Category } from "@/types/activity";

export function CategorySelector({
  categories,
  value,
  onChange,
  error,
  includeAll,
  label = "Category",
}: {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
  includeAll?: boolean;
  label?: string;
}) {
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)} error={error} required={!includeAll}>
      {includeAll ? <option value="">All categories</option> : <option value="" disabled>Choose a category</option>}
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
          {!c.isActive ? " (inactive)" : ""}
        </option>
      ))}
    </SelectField>
  );
}

export function CategoryDot({ color, label }: { color: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
