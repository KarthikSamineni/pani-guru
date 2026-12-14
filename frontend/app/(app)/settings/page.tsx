"use client";

import { useMemo, useState } from "react";
import { useSession } from "@/components/providers/session-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { DefaultDashboardDate, Settings, Theme, TimeFormat } from "@/types/user";
import { errorMessage } from "@/utils/errors";

type Editable = Omit<Settings, "email">;

function timeZones(current: string): string[] {
  const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return all.includes(current) ? all : [current, ...all];
}

export default function SettingsPage() {
  const { settings, updateSettings, logout } = useSession();
  const toast = useToast();
  const [f, setF] = useState<Editable>(() => ({
    name: settings.name,
    timezone: settings.timezone,
    timeFormat: settings.timeFormat,
    theme: settings.theme,
    defaultDashboardDate: settings.defaultDashboardDate,
    notificationsEnabled: settings.notificationsEnabled,
    reminderMinutesBefore: settings.reminderMinutesBefore,
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const zones = useMemo(() => timeZones(settings.timezone), [settings.timezone]);
  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => setF((p) => ({ ...p, [k]: v }));
  const permission = typeof Notification === "undefined" ? "unsupported" : Notification.permission;

  async function toggleNotifications(on: boolean) {
    if (on && typeof Notification !== "undefined" && Notification.permission === "default") {
      const result = await Notification.requestPermission();
      if (result !== "granted") {
        toast.error("Notifications are blocked in your browser.");
        return;
      }
    }
    set("notificationsEnabled", on);
  }

  async function save() {
    if (!f.name.trim()) return setError("Name is required.");
    setSaving(true);
    setError(null);
    try {
      await updateSettings({ ...f, name: f.name.trim() });
      toast.success("Settings saved.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" description="Your profile and app preferences." />
      <form className="flex max-w-2xl flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Card className="flex flex-col gap-4 p-4">
          <h2 className="font-medium">Profile</h2>
          <TextField label="Name" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={100} required />
          <TextField label="Email" value={settings.email} readOnly disabled hint="Email cannot be changed." />
        </Card>
        <Card className="flex flex-col gap-4 p-4">
          <h2 className="font-medium">Time & display</h2>
          <SelectField label="Time zone" value={f.timezone} onChange={(e) => set("timezone", e.target.value)} hint="“Today” and all reports follow this time zone.">
            {zones.map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}
          </SelectField>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Time format" value={f.timeFormat} onChange={(e) => set("timeFormat", e.target.value as TimeFormat)}>
              <option value="12h">12-hour (6:30 AM)</option>
              <option value="24h">24-hour (06:30)</option>
            </SelectField>
            <SelectField label="Theme" value={f.theme} onChange={(e) => set("theme", e.target.value as Theme)}>
              <option value="system">Match system</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </SelectField>
          </div>
          <SelectField label="Dashboard opens on" value={f.defaultDashboardDate} onChange={(e) => set("defaultDashboardDate", e.target.value as DefaultDashboardDate)}>
            <option value="TODAY">Today</option>
            <option value="LAST_VIEWED">Last viewed date</option>
          </SelectField>
        </Card>
        <Card className="flex flex-col gap-4 p-4">
          <h2 className="font-medium">Reminders</h2>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={f.notificationsEnabled}
              onChange={(e) => void toggleNotifications(e.target.checked)}
              disabled={permission === "unsupported"}
              className="h-4 w-4 accent-primary-600"
            />
            Browser reminders before activities start
          </label>
          {permission === "denied" && <Alert tone="warning">Notifications are blocked for this site. Allow them in your browser settings to get reminders.</Alert>}
          {permission === "unsupported" && <p className="text-sm text-neutral-500">This browser does not support notifications.</p>}
          {f.notificationsEnabled && (
            <SelectField label="Remind me" value={String(f.reminderMinutesBefore)} onChange={(e) => set("reminderMinutesBefore", Number(e.target.value))} hint="Reminders work while Pani Guru is open in a browser tab.">
              {[0, 5, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{m === 0 ? "At start time" : `${m} minutes before`}</option>)}
            </SelectField>
          )}
        </Card>
        <div className="flex items-center justify-between">
          <Button type="submit" loading={saving}>Save settings</Button>
          <Button variant="ghost" onClick={() => void logout()}>Log out</Button>
        </div>
      </form>
    </>
  );
}
