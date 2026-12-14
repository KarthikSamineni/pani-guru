"use client";

import { useEffect, useRef, useState } from "react";
import type { CategoryTotal, DayPoint } from "@/types/report";
import { formatDateShort, formatDuration } from "@/utils/time";

/**
 * Ranked category breakdown (part-to-whole as bars, not a donut). Bars use one
 * hue; the category's own colour appears only as a dot beside its name, so
 * identity never depends on colour alone.
 */
export function CategoryBars({ data }: { data: CategoryTotal[] }) {
  const rows = [...data].filter((c) => c.actualSeconds > 0).sort((a, b) => b.actualSeconds - a.actualSeconds);
  if (rows.length === 0) return <p className="text-sm text-neutral-500">No tracked time in this period.</p>;
  const max = rows[0].actualSeconds;
  return (
    <ul className="flex flex-col gap-3" aria-label="Time by category">
      {rows.map((c) => (
        <li key={c.categoryId} className="grid grid-cols-[minmax(7rem,10rem)_1fr_auto] items-center gap-3 text-sm" title={`${c.name}: ${formatDuration(c.actualSeconds)} (${c.percent}%)`}>
          <span className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
            <span className="truncate">{c.name}</span>
          </span>
          <span className="h-3 rounded-r bg-neutral-100 dark:bg-neutral-800" aria-hidden="true">
            <span className="block h-full rounded-r bg-primary-600 dark:bg-primary-500" style={{ width: `${Math.max(2, (c.actualSeconds / max) * 100)}%` }} />
          </span>
          <span className="tabular-nums text-neutral-600 dark:text-neutral-400">
            {formatDuration(c.actualSeconds)} · {c.percent}%
          </span>
        </li>
      ))}
    </ul>
  );
}

const H = 180;
const PAD_L = 36;
const PAD_T = 10;
const PAD_B = 22;

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** Daily completion % as columns, with hover tooltip and a table fallback. */
export function CompletionColumns({ days, statsThrough }: { days: DayPoint[]; statsThrough: string | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, measured] = useWidth<HTMLDivElement>();
  const points = days.filter((d) => statsThrough !== null && d.date <= statsThrough);
  if (points.length === 0) return <p className="text-sm text-neutral-500">No completed days in this period yet.</p>;
  const width = Math.max(220, measured);
  const slot = Math.min(48, (width - PAD_L) / points.length);
  const bar = Math.max(4, slot - 2);
  const y = (pct: number) => PAD_T + (H - PAD_B - PAD_T) * (1 - pct / 100);
  const label = (d: DayPoint) => `${formatDateShort(d.date)}: ${d.total === 0 ? "nothing scheduled" : `${d.completionPercent}% (${d.completed} of ${d.total})`}`;
  const every = Math.ceil(points.length / 8);
  const hovered = hover !== null ? points[hover] : null;

  return (
    <div>
      <div ref={box} className="relative overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${H}`} width={width} height={H} role="img" aria-label="Daily completion percentage" className="text-neutral-500" onMouseLeave={() => setHover(null)}>
          {[0, 50, 100].map((t) => (
            <g key={t}>
              <line x1={PAD_L} x2={width} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity={0.2} strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <text x={PAD_L - 6} y={y(t) + 4} textAnchor="end" fontSize={10} fill="currentColor">{t}%</text>
            </g>
          ))}
          {points.map((d, i) => {
            const x = PAD_L + i * slot + (slot - bar) / 2;
            const top = y(d.completionPercent);
            const h = H - PAD_B - top;
            return (
              <g key={d.date}>
                {h > 0 && (
                  <path
                    d={`M${x},${H - PAD_B} V${top + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, bar / 2)},-${Math.min(4, h)} H${x + bar - Math.min(4, bar / 2)} q${Math.min(4, bar / 2)},0 ${Math.min(4, bar / 2)},${Math.min(4, h)} V${H - PAD_B} Z`}
                    className={hover === i ? "fill-primary-700 dark:fill-primary-400" : "fill-primary-600 dark:fill-primary-500"}
                  />
                )}
                <rect x={PAD_L + i * slot} y={0} width={slot} height={H - PAD_B} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={label(d)} />
                {i % every === 0 && (
                  <text x={PAD_L + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize={10} fill="currentColor">{d.date.slice(8)}</text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p role="status" className="h-5 text-xs text-neutral-600 dark:text-neutral-400">
        {hovered
          ? `${formatDateShort(hovered.date)} · ${hovered.total === 0 ? "nothing scheduled" : `${hovered.completionPercent}% (${hovered.completed} of ${hovered.total})`} · ${formatDuration(hovered.actualSeconds)} tracked`
          : "Hover or focus a day for details."}
      </p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-neutral-500">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-xs text-neutral-500">
            <tr><th className="py-1">Date</th><th>Completed</th><th>Completion</th><th>Time tracked</th></tr>
          </thead>
          <tbody className="tabular-nums">
            {points.map((d) => (
              <tr key={d.date} className="border-t border-neutral-100 dark:border-neutral-800">
                <td className="py-1">{formatDateShort(d.date)}</td>
                <td>{d.completed} / {d.total}</td>
                <td>{d.completionPercent}%</td>
                <td>{formatDuration(d.actualSeconds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
