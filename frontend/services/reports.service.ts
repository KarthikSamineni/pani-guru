import type { ActivityReport, CategoryTotal, DailyReport, RangeReport } from "@/types/report";
import { apiFetch, apiRequest } from "./api-client";

export type ExportPeriod =
  | { period: "daily"; date: string }
  | { period: "weekly" | "range"; startDate: string; endDate: string }
  | { period: "monthly"; month: number; year: number };

export const reportsService = {
  daily: (date: string) => apiRequest<DailyReport>("/reports/daily", { query: { date } }),
  weekly: (startDate: string, endDate: string) => apiRequest<RangeReport>("/reports/weekly", { query: { startDate, endDate } }),
  range: (startDate: string, endDate: string) => apiRequest<RangeReport>("/reports/range", { query: { startDate, endDate } }),
  monthly: (month: number, year: number) => apiRequest<RangeReport>("/reports/monthly", { query: { month, year } }),
  category: (startDate: string, endDate: string) =>
    apiRequest<{ startDate: string; endDate: string; categories: CategoryTotal[] }>("/reports/category", { query: { startDate, endDate } }),
  activity: (recurringId: string) => apiRequest<ActivityReport>(`/reports/activity/${recurringId}`),

  /** Downloads the CSV through the browser. */
  async exportCsv(p: ExportPeriod): Promise<void> {
    const res = await apiFetch("/reports/export", { query: { type: "csv", ...p } });
    const blob = await res.blob();
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "pani-guru-report.csv";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
