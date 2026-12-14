"use client";

import { useCallback, useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/components/providers/session-provider";
import { todayIn } from "@/utils/time";

const LAST_VIEWED_KEY = "lastViewedDate";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Selected date kept in the URL (?date=). Defaults to today in the user's
 * timezone, or the last viewed date when that setting is chosen.
 */
export function useSelectedDate(): { date: string; today: string; setDate: (d: string) => void } {
  const { settings } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = useMemo(() => todayIn(settings.timezone), [settings.timezone]);

  const fromUrl = params.get("date");
  let date = today;
  if (fromUrl && DATE_RE.test(fromUrl)) {
    date = fromUrl;
  } else if (settings.defaultDashboardDate === "LAST_VIEWED" && typeof window !== "undefined") {
    const last = window.localStorage.getItem(LAST_VIEWED_KEY);
    if (last && DATE_RE.test(last)) date = last;
  }

  useEffect(() => {
    try {
      window.localStorage.setItem(LAST_VIEWED_KEY, date);
    } catch {
      // ignore unavailable storage
    }
  }, [date]);

  const setDate = useCallback(
    (d: string) => {
      const next = new URLSearchParams(params.toString());
      if (d === today) next.delete("date");
      else next.set("date", d);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router, today],
  );

  return { date, today, setDate };
}
