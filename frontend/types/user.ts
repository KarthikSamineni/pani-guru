export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export type TimeFormat = "12h" | "24h";
export type Theme = "light" | "dark" | "system";
export type DefaultDashboardDate = "TODAY" | "LAST_VIEWED";

export interface Settings {
  name: string;
  email: string;
  timezone: string;
  timeFormat: TimeFormat;
  theme: Theme;
  defaultDashboardDate: DefaultDashboardDate;
  notificationsEnabled: boolean;
  reminderMinutesBefore: number;
}
