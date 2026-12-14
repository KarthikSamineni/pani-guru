import { AppShell } from "@/components/layout/app-shell";
import { ActiveTimerProvider } from "@/components/providers/active-timer-provider";
import { ReminderScheduler } from "@/components/providers/reminder-scheduler";
import { SessionProvider } from "@/components/providers/session-provider";
import { RunningTimerBanner } from "@/components/timer/running-timer-banner";
import { ToastProvider } from "@/components/ui/toast";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <SessionProvider>
        <ActiveTimerProvider>
          <ReminderScheduler />
          <AppShell banner={<RunningTimerBanner />}>{children}</AppShell>
        </ActiveTimerProvider>
      </SessionProvider>
    </ToastProvider>
  );
}
