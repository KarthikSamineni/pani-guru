import { CompletionBar } from "@/components/dashboard/completion-bar";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Card } from "@/components/ui/card";
import { DoneIcon, PendingIcon, SkipIcon, TimerIcon, TrendIcon } from "@/components/ui/icons";
import type { DaySummary } from "@/types/activity";
import { formatDuration, formatMinutes } from "@/utils/time";

/** Day totals and completion progress (spec §5.1 A + B). Compact = progress bar only. */
export function DailyProgressCard({ summary, liveActualSeconds, compact }: { summary: DaySummary; liveActualSeconds: number; compact?: boolean }) {
  const pct = summary.completionPercent;
  const progress = (
    <Card className="p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">Daily progress</p>
        <p className="text-sm tabular-nums text-neutral-600 dark:text-neutral-400">
          {summary.completed} of {summary.total - summary.cancelled} done ·{" "}
          <strong className="text-base text-primary-700 dark:text-primary-300">{pct}%</strong>
        </p>
      </div>
      <CompletionBar summary={summary} />
    </Card>
  );
  if (compact) return progress;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Completion" value={`${pct}%`} sub={`${summary.completed} of ${summary.total - summary.cancelled} activities`} icon={TrendIcon} tone="primary" />
        <StatTile label="Completed" value={summary.completed} icon={DoneIcon} tone="green" />
        <StatTile label="Pending" value={summary.pending + summary.inProgress} sub={summary.inProgress ? `${summary.inProgress} in progress` : undefined} icon={PendingIcon} tone="secondary" />
        <StatTile label="Skipped" value={summary.skipped} sub={summary.cancelled ? `${summary.cancelled} cancelled` : undefined} icon={SkipIcon} tone="orange" />
        <StatTile label="Time tracked" value={formatDuration(liveActualSeconds)} sub={`Planned ${formatMinutes(summary.plannedMinutes)}`} icon={TimerIcon} tone="pink" className="col-span-2 md:col-span-1" />
      </div>
      {progress}
    </div>
  );
}
