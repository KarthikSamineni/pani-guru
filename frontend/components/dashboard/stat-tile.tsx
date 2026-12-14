import type { ComponentType } from "react";
import { cn } from "@/utils/cn";

export type Tone = "primary" | "green" | "secondary" | "orange" | "pink" | "red";

/** Icon chip colours per tone. Text always uses text inks, never the tone colour alone. */
const TONES: Record<Tone, string> = {
  primary: "bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300",
  green: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
  secondary: "bg-secondary-100 text-secondary-700 dark:bg-secondary-900 dark:text-secondary-200",
  orange: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  pink: "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300",
  red: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
};

export function StatTile({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  className,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: ComponentType<{ size?: number }>;
  tone: Tone;
  className?: string;
}) {
  return (
    <div className={cn("surface flex items-center gap-3 p-4 transition-shadow hover:shadow-(--shadow-pop)", className)}>
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", TONES[tone])}>
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-neutral-500">{label}</p>
        <p className="text-xl font-bold tabular-nums text-neutral-900 dark:text-neutral-50">{value}</p>
        {sub && <p className="truncate text-xs text-neutral-500">{sub}</p>}
      </div>
    </div>
  );
}
