"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { PlusIcon } from "@/components/ui/icons";
import { PageLoader } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { useCategories } from "@/hooks/use-categories";
import { categoriesService } from "@/services/categories.service";
import type { Category } from "@/types/activity";
import { cn } from "@/utils/cn";
import { errorMessage } from "@/utils/errors";

const SWATCHES = ["#2563EB", "#16A34A", "#9333EA", "#DB2777", "#EA580C", "#CA8A04", "#0D9488", "#0891B2", "#6366F1", "#64748B"];

function CategoryForm({ existing, onClose, onSaved }: { existing: Category | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(existing?.name ?? "");
  const [color, setColor] = useState(existing?.color ?? SWATCHES[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return setError("Name is required.");
    setSaving(true);
    setError(null);
    try {
      if (existing) await categoriesService.update(existing.id, { name, color });
      else await categoriesService.create({ name, color });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={existing ? "Edit category" : "New category"}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="category-form" loading={saving}>Save</Button>
        </>
      }
    >
      <form id="category-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Colour</legend>
          <div className="flex flex-wrap items-center gap-2">
            {SWATCHES.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`Colour ${s}`}
                aria-pressed={color.toUpperCase() === s}
                onClick={() => setColor(s)}
                className={cn("h-8 w-8 rounded-full border-2", color.toUpperCase() === s ? "border-neutral-900 dark:border-white" : "border-transparent")}
                style={{ backgroundColor: s }}
              />
            ))}
            <label className="ml-1 flex items-center gap-2 text-sm">
              <span className="sr-only">Custom colour</span>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-8 w-10 cursor-pointer rounded border border-neutral-300 dark:border-neutral-700" />
            </label>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

export default function CategoriesPage() {
  const toast = useToast();
  const list = useCategories();
  const [editing, setEditing] = useState<Category | "new" | null>(null);

  async function toggle(c: Category) {
    try {
      await categoriesService.update(c.id, { isActive: !c.isActive });
      toast.success(c.isActive ? "Category deactivated." : "Category reactivated.");
      await list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Categories"
        description="Group activities to see where your time goes. Inactive categories stay on past activities."
        actions={<Button onClick={() => setEditing("new")}><PlusIcon size={16} /> New category</Button>}
      />
      {list.error && <Alert tone="error">{list.error}</Alert>}
      {list.loading && !list.data ? (
        <PageLoader />
      ) : (
        <Card>
          <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {(list.data ?? []).map((c) => (
              <li key={c.id} className={cn("flex items-center gap-3 px-4 py-3", !c.isActive && "opacity-60")}>
                <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="flex-1 font-medium">
                  {c.name}
                  {!c.isActive && <span className="ml-2 text-xs font-normal text-neutral-500">Inactive</span>}
                </span>
                <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => void toggle(c)}>{c.isActive ? "Deactivate" : "Reactivate"}</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {editing && (
        <CategoryForm
          existing={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success("Category saved.");
            setEditing(null);
            void list.reload();
          }}
        />
      )}
    </>
  );
}
