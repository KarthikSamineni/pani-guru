import type { DaySummary } from "@/types/activity";

/**
 * Completed vs in progress vs skipped vs pending, as one segmented bar with a
 * legend (labels + counts), so status never relies on colour alone.
 */
export function CompletionBar({ summary }: { summary: DaySummary }) {
  const parts = [
    { key: "completed", label: "Completed", value: summary.completed, bar: "bg-green-500", dot: "bg-green-500" },
    { key: "inProgress", label: "In progress", value: summary.inProgress, bar: "bg-primary-600", dot: "bg-primary-600" },
    { key: "skipped", label: "Skipped", value: summary.skipped, bar: "bg-orange-400", dot: "bg-orange-400" },
    { key: "pending", label: "Pending", value: summary.pending, bar: "bg-secondary-300", dot: "bg-secondary-300" },
  ];
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Completed activities"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={summary.completionPercent}
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800"
      >
        {total > 0 &&
          parts.filter((p) => p.value > 0).map((p) => (
            <div key={p.key} className={`${p.bar} h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-300`} style={{ width: `${(p.value / total) * 100}%` }} />
          ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${p.dot}`} />
            {p.label} <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
