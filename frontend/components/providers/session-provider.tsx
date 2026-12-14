"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import { settingsService } from "@/services/settings.service";
import type { Settings, User } from "@/types/user";
import { errorMessage } from "@/utils/errors";
import { applyTheme } from "@/utils/theme";
import { PageLoader } from "@/components/ui/spinner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface Session {
  user: User;
  settings: Settings;
  updateSettings: (patch: Partial<Omit<Settings, "email">>) => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** Loads the signed-in user and settings once for the whole app area. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([authService.me(), settingsService.get()])
      .then(([me, s]) => {
        if (!active) return;
        setUser(me.user);
        setSettings(s);
        setError(null);
      })
      .catch((err: unknown) => active && setError(errorMessage(err)));
    return () => {
      active = false;
    };
  }, [attempt]);

  // Keep the theme in sync with the saved preference (and the OS when "system").
  useEffect(() => {
    if (!settings) return;
    applyTheme(settings.theme);
    if (settings.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [settings]);

  const updateSettings = useCallback(async (patch: Partial<Omit<Settings, "email">>) => {
    const next = await settingsService.update(patch);
    setSettings(next);
    setUser((u) => (u ? { ...u, name: next.name } : u));
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }, [router]);

  const value = useMemo(
    () => (user && settings ? { user, settings, updateSettings, logout } : null),
    [user, settings, updateSettings, logout],
  );

  if (error) {
    return (
      <div className="mx-auto mt-20 flex max-w-md flex-col gap-3 px-6">
        <Alert tone="error">{error}</Alert>
        <Button variant="secondary" onClick={() => setAttempt((a) => a + 1)}>
          Try again
        </Button>
      </div>
    );
  }
  if (!value) return <PageLoader label="Loading your day…" />;
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
