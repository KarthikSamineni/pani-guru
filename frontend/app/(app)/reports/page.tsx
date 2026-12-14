"use client";

import { useState } from "react";
import { ActivityStatusBadge } from "@/components/activities/activity-status-badge";
import { CategoryBars, CompletionColumns } from "@/components/reports/charts";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { DateField } from "@/components/ui/date-field";
import { SelectField } from "@/components/ui/field";
import { PageLoader } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { useAsync } from "@/hooks/use-async";
import { recurringService } from "@/services/recurring.service";
import { reportsService, type ExportPeriod } from "@/services/reports.service";
import type { DailyActivity, DaySummary } from "@/types/activity";
import type { DailyReport, RangeReport } from "@/types/report";
import { cn } from "@/utils/cn";
import { errorMessage } from "@/utils/errors";
import { addDays, formatDateLong, formatDateShort, formatDuration, formatMinutes, formatRange, monthBounds, todayIn, weekBounds } from "@/utils/time";

type Preset = "today" | "yesterday" | "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth" | "custom";
const PRESETS: Array<[Preset, string]> = [
  ["today", "Today"], ["yesterday", "Yesterday"], ["thisWeek", "This week"], ["lastWeek", "Last week"],
  ["thisMonth", "This month"], ["lastMonth", "Last month"], ["custom", "Custom"],
];

interface Period { start: string; end: string; exp: ExportPeriod }

function periodOf(p: Preset, today: string, custom: { start: string; end: string }): Period {
  const day = (d: string): Period => ({ start: d, end: d, exp: { period: "daily", date: d } });
  const week = (d: string): Period => { const w = weekBounds(d); return { ...w, exp: { period: "weekly", startDate: w.start, endDate: w.end } }; };
  const month = (d: string): Period => { const m = monthBounds(d); return { start: m.start, end: m.end, exp: { period: "monthly", month: m.month, year: m.year } }; };
  switch (p) {
    case "today": return day(today);
    case "yesterday": return day(addDays(today, -1));
    case "thisWeek": return week(today);
    case "lastWeek": return week(addDays(today, -7));
    case "thisMonth": return month(today);
    case "lastMonth": return month(addDays(monthBounds(today).start, -1));
    case "custom": return custom.start === custom.end ? day(custom.start) : { ...custom, exp: { period: "range", startDate: custom.start, endDate: custom.end } };
  }
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-neutral-500">{sub}</p>}
    </Card>
  );
}

function SummaryTiles({ s }: { s: DaySummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Completion" value={`${s.completionPercent}%`} sub={`${s.completed} of ${s.total - s.cancelled} activities`} />
      <Stat label="Time tracked" value={formatDuration(s.actualSeconds)} sub={`Planned ${formatMinutes(s.plannedMinutes)}`} />
      <Stat label="Skipped" value={String(s.skipped)} sub={`${s.cancelled} cancelled`} />
      <Stat label="Not done" value={String(s.pending + s.inProgress)} />
    </div>
  );
}

function ActivityList({ title, items, empty }: { title: string; items: DailyActivity[]; empty: string }) {
  const { settings } = useSession();
  return (
    <Card className="p-4">
      <h2 className="mb-3 font-medium">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-neutral-500">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-3">
              <span className="w-32 shrink-0 text-neutral-500">{formatRange(a.startTime, a.endTime, settings.timeFormat)}</span>
              <span className="flex-1">{a.title}</span>
              <span className="tabular-nums text-neutral-500">{formatDuration(a.actualSeconds)}</span>
              <ActivityStatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DailyView({ r }: { r: DailyReport }) {
  return (
    <div className="flex flex-col gap-5">
      <SummaryTiles s={r.summary} />
      <Card className="p-4">
        <h2 className="mb-3 font-medium">Time by category</h2>
        <CategoryBars data={r.byCategory} />
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <ActivityList title="Not completed" items={r.notCompleted} empty="Everything scheduled was handled." />
        <ActivityList title="Completed outside scheduled time" items={r.completedOutsideSchedule} empty="Nothing completed outside its slot." />
      </div>
      <ActivityList title="All activities" items={r.activities} empty="Nothing scheduled on this day." />
    </div>
  );
}

function RangeView({ r }: { r: RangeReport }) {
  if (!r.statsThrough) return <EmptyState title="This period hasn’t started yet" description="Reports cover days up to today." />;
  return (
    <div className="flex flex-col gap-5">
      <SummaryTiles s={r.summary} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Average daily completion" value={`${r.averageDailyCompletion}%`} />
        <Stat label="Average time per day" value={formatDuration(r.averageActualSecondsPerDay)} />
        <Stat label="Best day" value={r.bestDay ? `${r.bestDay.completionPercent}%` : "—"} sub={r.bestDay ? formatDateShort(r.bestDay.date) : undefined} />
        <Stat label="Lowest day" value={r.worstDay ? `${r.worstDay.completionPercent}%` : "—"} sub={r.worstDay ? formatDateShort(r.worstDay.date) : undefined} />
      </div>
      <Card className="p-4">
        <h2 className="mb-3 font-medium">Daily completion</h2>
        <CompletionColumns days={r.days} statsThrough={r.statsThrough} />
      </Card>
      <Card className="p-4">
        <h2 className="mb-3 font-medium">Time by category</h2>
        <CategoryBars data={r.byCategory} />
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3 font-medium">Most time-consuming</h2>
          {r.mostTimeConsuming.length === 0 ? <p className="text-sm text-neutral-500">No tracked time yet.</p> : (
            <ol className="flex flex-col gap-1.5 text-sm">
              {r.mostTimeConsuming.map((m) => <li key={m.title} className="flex justify-between"><span>{m.title}</span><span className="tabular-nums text-neutral-500">{formatDuration(m.actualSeconds)}</span></li>)}
            </ol>
          )}
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 font-medium">Most skipped</h2>
          {r.mostSkipped.length === 0 ? <p className="text-sm text-neutral-500">Nothing skipped. 🎉</p> : (
            <ol className="flex flex-col gap-1.5 text-sm">
              {r.mostSkipped.map((m) => <li key={m.title} className="flex justify-between"><span>{m.title}</span><span className="tabular-nums text-neutral-500">{m.count}×</span></li>)}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}

function PeriodReport({ period }: { period: Period }) {
  const single = period.start === period.end;
  const report = useAsync<DailyReport | RangeReport>(
    () => (single ? reportsService.daily(period.start) : reportsService.range(period.start, period.end)),
    `${period.start}-${period.end}`,
  );
  if (report.error) return <Alert tone="error">{report.error}</Alert>;
  if (report.loading || !report.data) return <PageLoader />;
  return "days" in report.data ? <RangeView r={report.data} /> : <DailyView r={report.data} />;
}

function ActivityReportView() {
  const { settings } = useSession();
  const templates = useAsync(() => recurringService.list(true), "recurring-all");
  const [id, setId] = useState("");
  const selected = id || templates.data?.[0]?.id || "";
  const report = useAsync(() => (selected ? reportsService.activity(selected) : Promise.resolve(null)), `activity-${selected}`);
  if (templates.loading && !templates.data) return <PageLoader />;
  if (!templates.data?.length) return <EmptyState title="No regular activities" description="Activity reports cover activities from your regular schedule." />;
  const r = report.data;
  return (
    <div className="flex flex-col gap-5">
      <SelectField label="Activity" value={selected} onChange={(e) => setId(e.target.value)} className="max-w-sm">
        {templates.data.map((t) => <option key={t.id} value={t.id}>{t.title}{t.isActive ? "" : " (inactive)"}</option>)}
      </SelectField>
      {report.error && <Alert tone="error">{report.error}</Alert>}
      {!r ? <PageLoader /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Completion" value={`${r.completionPercent}%`} sub={`${r.completed} of ${r.scheduled - r.cancelled}`} />
            <Stat label="Skipped" value={String(r.skipped)} />
            <Stat label="Total time" value={formatDuration(r.totalActualSeconds)} />
            <Stat label="Average per session day" value={formatDuration(r.averageActualSeconds)} />
          </div>
          <Card className="p-4">
            <h2 className="mb-3 font-medium">History</h2>
            {r.history.length === 0 ? <p className="text-sm text-neutral-500">No days up to today yet.</p> : (
              <ul className="flex flex-col gap-2 text-sm">
                {r.history.map((a) => (
                  <li key={a.id} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 text-neutral-500">{formatDateShort(a.activityDate)}</span>
                    <span className="flex-1 text-neutral-600 dark:text-neutral-400">{formatRange(a.startTime, a.endTime, settings.timeFormat)}</span>
                    <span className="tabular-nums text-neutral-500">{formatDuration(a.actualSeconds)}</span>
                    <ActivityStatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const { settings } = useSession();
  const toast = useToast();
  const today = todayIn(settings.timezone);
  const [tab, setTab] = useState<"period" | "activity">("period");
  const [preset, setPreset] = useState<Preset>("today");
  const [custom, setCustom] = useState({ start: addDays(today, -6), end: today });
  const [exporting, setExporting] = useState(false);
  const customInvalid = preset === "custom" && (!custom.start || !custom.end || custom.end < custom.start);
  const period = periodOf(preset, today, custom);

  async function exportCsv() {
    setExporting(true);
    try {
      await reportsService.exportCsv(period.exp);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description="See how your days went and where your time goes."
        actions={tab === "period" && <Button variant="secondary" onClick={() => void exportCsv()} loading={exporting} disabled={customInvalid}>Export CSV</Button>}
      />
      <div role="tablist" className="mb-5 flex gap-1 border-b border-neutral-200 dark:border-neutral-800">
        {(["period", "activity"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", tab === t ? "border-primary-600 text-primary-700 dark:text-primary-400" : "border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200")}>
            {t === "period" ? "By period" : "By activity"}
          </button>
        ))}
      </div>
      {tab === "activity" ? <ActivityReportView /> : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end gap-2">
            {PRESETS.map(([p, label]) => (
              <Button key={p} size="sm" variant={preset === p ? "primary" : "secondary"} aria-pressed={preset === p} onClick={() => setPreset(p)}>{label}</Button>
            ))}
            {preset === "custom" && (
              <div className="flex items-end gap-2">
                <DateField floating label="From" value={custom.start} max={today} onChange={(d) => setCustom({ ...custom, start: d })} />
                <DateField floating label="To" value={custom.end} min={custom.start} onChange={(d) => setCustom({ ...custom, end: d })} />
              </div>
            )}
          </div>
          <p className="text-sm text-neutral-500">
            {period.start === period.end ? formatDateLong(period.start) : `${formatDateShort(period.start)} – ${formatDateShort(period.end)}`}
          </p>
          {customInvalid ? <Alert tone="warning">Choose a valid date range.</Alert> : <PeriodReport key={`${period.start}-${period.end}`} period={period} />}
        </div>
      )}
    </>
  );
}
