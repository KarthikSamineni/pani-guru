"use client";

import { useState } from "react";
import { CategoryDot } from "@/components/activities/category-selector";
import { RecurringForm } from "@/components/recurring/recurring-form";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { MoreIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { PageLoader } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { useAsync } from "@/hooks/use-async";
import { useCategories } from "@/hooks/use-categories";
import { recurringService } from "@/services/recurring.service";
import type { RecurringActivity } from "@/types/activity";
import { cn } from "@/utils/cn";
import { errorMessage } from "@/utils/errors";
import { formatDateShort, formatRange, repeatLabel } from "@/utils/time";

export default function RecurringPage() {
  const { settings } = useSession();
  const toast = useToast();
  const list = useAsync(() => recurringService.list(true), "recurring");
  const categories = useCategories();
  const [editing, setEditing] = useState<RecurringActivity | "new" | null>(null);
  const [deactivating, setDeactivating] = useState<RecurringActivity | null>(null);
  const [deleting, setDeleting] = useState<RecurringActivity | null>(null);
  const [busy, setBusy] = useState(false);

  const active = (list.data ?? []).filter((r) => r.isActive);
  const inactive = (list.data ?? []).filter((r) => !r.isActive);

  async function run(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      setDeactivating(null);
      setDeleting(null);
      await list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const row = (r: RecurringActivity) => (
    <li key={r.id} className={cn("flex items-center gap-3 px-4 py-3", !r.isActive && "opacity-70")}>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{r.title}</p>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {formatRange(r.startTime, r.endTime, settings.timeFormat)} · {repeatLabel(r.repeatType, r.repeatDays)}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-neutral-500">
          <CategoryDot color={r.category.color} label={r.category.name} />
          <span>
            From {formatDateShort(r.activeFrom)}
            {r.activeUntil ? ` until ${formatDateShort(r.activeUntil)}` : ""}
          </span>
        </div>
      </div>
      <Menu
        label={`Actions for ${r.title}`}
        trigger={<MoreIcon />}
        items={
          r.isActive
            ? [
                { label: "Edit", onSelect: () => setEditing(r) },
                { label: "Deactivate", onSelect: () => setDeactivating(r), danger: true },
              ]
            : [
                { label: "Reactivate", onSelect: () => void run(() => recurringService.update(r.id, { isActive: true }), "Reactivated.") },
                { label: "Delete permanently", onSelect: () => setDeleting(r), danger: true, icon: <TrashIcon size={16} /> },
              ]
        }
      />
    </li>
  );

  return (
    <>
      <PageHeader
        title="Regular schedule"
        description="Define your regular day once. These activities appear automatically on every matching day."
        actions={
          <Button onClick={() => setEditing("new")} disabled={!categories.data}>
            <PlusIcon size={16} /> Add regular activity
          </Button>
        }
      />
      {list.error && <Alert tone="error">{list.error}</Alert>}
      {list.loading && !list.data ? (
        <PageLoader />
      ) : active.length === 0 ? (
        <EmptyState
          title="No regular activities yet"
          description="Add things you do most days, like exercise, office work or reading."
          action={<Button onClick={() => setEditing("new")}><PlusIcon size={16} /> Add regular activity</Button>}
        />
      ) : (
        <Card>
          <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">{active.map(row)}</ul>
        </Card>
      )}
      {inactive.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-medium text-neutral-500">Inactive</h2>
          <Card>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">{inactive.map(row)}</ul>
          </Card>
        </section>
      )}

      {editing && categories.data && (
        <RecurringForm
          existing={editing === "new" ? null : editing}
          categories={categories.data}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            toast.success(m);
            setEditing(null);
            void list.reload();
          }}
        />
      )}
      <ConfirmationDialog
        open={deactivating !== null}
        title="Deactivate this activity?"
        message={
          <>
            “{deactivating?.title}” will stop appearing on upcoming days. Days you completed, skipped or changed are kept. You can reactivate it later.
          </>
        }
        confirmLabel="Deactivate"
        tone="danger"
        loading={busy}
        onCancel={() => setDeactivating(null)}
        onConfirm={() => deactivating && void run(() => recurringService.deactivate(deactivating.id), "Deactivated.")}
      />
      <ConfirmationDialog
        open={deleting !== null}
        title="Delete this regular activity?"
        message={
          <>
            “{deleting?.title}” will be removed from your regular schedule for good, along with its activity report. Days already on your
            schedule (completed, skipped or changed) are kept as one-time activities. This cannot be undone.
          </>
        }
        confirmLabel="Delete permanently"
        tone="danger"
        loading={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && void run(() => recurringService.removePermanently(deleting.id), "Regular activity deleted.")}
      />
    </>
  );
}
