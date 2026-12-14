"use client";

import Link from "next/link";
import { CompletionColumns } from "@/components/reports/charts";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useAsync } from "@/hooks/use-async";
import { reportsService } from "@/services/reports.service";
import { weekBounds } from "@/utils/time";

/** This week's daily completion, refreshed whenever `refreshKey` changes. */
export function WeekCard({ today, refreshKey }: { today: string; refreshKey: number }) {
  const { start, end } = weekBounds(today);
  const week = useAsync(() => reportsService.weekly(start, end), `week-${start}-${refreshKey}`);
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">This week</h2>
        {week.data && <span className="text-xs text-neutral-500">Avg {week.data.averageDailyCompletion}%</span>}
      </div>
      {week.error ? (
        <p className="text-sm text-red-700">{week.error}</p>
      ) : !week.data ? (
        <div className="flex h-40 items-center justify-center text-primary-600"><Spinner /></div>
      ) : (
        <CompletionColumns days={week.data.days} statsThrough={week.data.statsThrough} />
      )}
      <Link href="/reports" className="mt-1 inline-block text-xs font-semibold text-primary-700 hover:underline dark:text-primary-300">
        Open reports →
      </Link>
    </Card>
  );
}
