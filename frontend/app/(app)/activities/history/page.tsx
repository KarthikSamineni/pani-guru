"use client";

import { useState } from "react";
import { ActivityStatusBadge, STATUS_LABELS } from "@/components/activities/activity-status-badge";
import { CategoryDot, CategorySelector } from "@/components/activities/category-selector";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { DateField } from "@/components/ui/date-field";
import { SelectField, TextField } from "@/components/ui/field";
import { PageLoader } from "@/components/ui/spinner";
import { useAsync } from "@/hooks/use-async";
import { useCategories } from "@/hooks/use-categories";
import { dailyService, type SearchParams } from "@/services/daily.service";
import type { ActivityStatus } from "@/types/activity";
import { formatDateShort, formatDuration, formatRange } from "@/utils/time";

const PAGE_SIZE = 20;

export default function HistoryPage() {
  const { settings } = useSession();
  const categories = useCategories();
  const [draft, setDraft] = useState<SearchParams>({});
  const [params, setParams] = useState<SearchParams>({ page: 1 });
  const results = useAsync(() => dailyService.search({ ...params, pageSize: PAGE_SIZE }), JSON.stringify(params));

  const totalPages = results.data ? Math.max(1, Math.ceil(results.data.total / PAGE_SIZE)) : 1;
  const page = params.page ?? 1;

  return (
    <>
      <PageHeader title="Activity history" description="Search past activities by name, category, date or status." />
      <Card className="mb-5 p-4">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            setParams({ ...draft, page: 1 });
          }}
        >
          <TextField label="Activity name" value={draft.q ?? ""} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder="e.g. Exercise" />
          <CategorySelector categories={categories.data ?? []} value={draft.categoryId ?? ""} onChange={(id) => setDraft({ ...draft, categoryId: id || undefined })} includeAll />
          <SelectField label="Status" value={draft.status ?? ""} onChange={(e) => setDraft({ ...draft, status: (e.target.value || undefined) as ActivityStatus | undefined })}>
            <option value="">Any status</option>
            {(Object.keys(STATUS_LABELS) as ActivityStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </SelectField>
          <DateField floating optional label="From" value={draft.from ?? ""} max={draft.to} onChange={(d) => setDraft({ ...draft, from: d || undefined })} placeholder="Any date" />
          <DateField floating optional label="To" value={draft.to ?? ""} min={draft.from} onChange={(d) => setDraft({ ...draft, to: d || undefined })} placeholder="Any date" />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
            <Button type="submit">Search</Button>
            <Button variant="ghost" onClick={() => { setDraft({}); setParams({ page: 1 }); }}>Clear</Button>
          </div>
        </form>
      </Card>

      {results.error && <Alert tone="error">{results.error}</Alert>}
      {results.loading && !results.data ? (
        <PageLoader />
      ) : results.data && results.data.items.length === 0 ? (
        <EmptyState title="No activities found" description="Try a different name, date range or status." />
      ) : (
        results.data && (
          <>
            <p className="mb-2 text-sm text-neutral-500">{results.data.total} activities</p>
            <Card>
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {results.data.items.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                    <span className="w-28 shrink-0 text-sm text-neutral-500">{formatDateShort(a.activityDate)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{a.title}</span>
                      <span className="ml-2 text-sm text-neutral-500">{formatRange(a.startTime, a.endTime, settings.timeFormat)}</span>
                      <span className="mt-0.5 block"><CategoryDot color={a.category.color} label={a.category.name} /></span>
                    </span>
                    <span className="text-sm tabular-nums text-neutral-600 dark:text-neutral-400">{formatDuration(a.actualSeconds)}</span>
                    <ActivityStatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            </Card>
            <nav aria-label="Pagination" className="mt-4 flex items-center justify-between">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setParams({ ...params, page: page - 1 })}>Previous</Button>
              <span className="text-sm text-neutral-500">Page {page} of {totalPages}</span>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => setParams({ ...params, page: page + 1 })}>Next</Button>
            </nav>
          </>
        )
      )}
    </>
  );
}
