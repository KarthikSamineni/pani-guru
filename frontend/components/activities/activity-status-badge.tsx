import type { ActivityStatus } from "@/types/activity";
import { cn } from "@/utils/cn";

const STYLES: Record<ActivityStatus, { label: string; className: string }> = {
  COMPLETED: { label: "Completed", className: "bg-green-100 text-green-800 ring-green-600/15 dark:bg-green-950 dark:text-green-300" },
  IN_PROGRESS: { label: "In progress", className: "bg-primary-100 text-primary-800 ring-primary-600/15 dark:bg-primary-950 dark:text-primary-300" },
  PENDING: { label: "Pending", className: "bg-secondary-100 text-secondary-800 ring-secondary-600/15 dark:bg-secondary-900 dark:text-secondary-200" },
  SKIPPED: { label: "Skipped", className: "bg-orange-100 text-orange-800 ring-orange-600/20 dark:bg-orange-950 dark:text-orange-300" },
  CANCELLED: { label: "Cancelled", className: "bg-red-50 text-red-700 line-through ring-red-600/15 dark:bg-red-950 dark:text-red-300" },
};

/** Status shown as text plus colour (never colour alone). */
export function ActivityStatusBadge({ status, paused }: { status: ActivityStatus; paused?: boolean }) {
  const s = STYLES[status];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", paused && status === "IN_PROGRESS" ? "bg-pink-100 text-pink-700 ring-pink-600/15" : s.className)}>
      {paused && status === "IN_PROGRESS" ? "Paused" : s.label}
    </span>
  );
}

export const STATUS_LABELS: Record<ActivityStatus, string> = Object.fromEntries(
  Object.entries(STYLES).map(([k, v]) => [k, v.label]),
) as Record<ActivityStatus, string>;
