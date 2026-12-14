"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/components/providers/session-provider";
import {
  BookIcon,
  CalendarIcon,
  ChartIcon,
  CloseIcon,
  HistoryIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  RepeatIcon,
  SettingsIcon,
  TagIcon,
} from "@/components/ui/icons";
import { cn } from "@/utils/cn";

const PRIMARY = [
  { href: "/dashboard", label: "Dashboard", icon: HomeIcon },
  { href: "/schedule", label: "Daily Schedule", icon: CalendarIcon },
  { href: "/reports", label: "Reports", icon: ChartIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

const MANAGE = [
  { href: "/activities/recurring", label: "Regular schedule", icon: RepeatIcon },
  { href: "/categories", label: "Categories", icon: TagIcon },
  { href: "/journal", label: "Journal", icon: BookIcon },
  { href: "/activities/history", label: "History", icon: HistoryIcon },
];

function NavLink({ href, label, icon: Icon, small }: { href: string; label: string; icon: typeof HomeIcon; small?: boolean }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 font-medium transition-colors",
        small ? "py-1.5 text-sm" : "py-2 text-[15px]",
        active
          ? "bg-primary-600 text-white shadow-sm shadow-primary-600/30"
          : "text-neutral-600 hover:bg-primary-50 hover:text-primary-700 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100",
      )}
    >
      <Icon size={small ? 16 : 18} />
      {label}
    </Link>
  );
}

function Sidebar({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="flex h-full flex-col gap-6 px-3 py-5">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-3 text-lg font-bold tracking-tight">
        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-xl bg-linear-to-br from-primary-600 to-pink-400 text-sm text-white shadow-sm shadow-primary-600/30">
          P
        </span>
        Pani Guru
      </Link>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {PRIMARY.map((l) => (
          <NavLink key={l.href} {...l} />
        ))}
      </nav>
      <nav aria-label="Manage" className="flex flex-col gap-0.5">
        <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">Manage</p>
        {MANAGE.map((l) => (
          <NavLink key={l.href} {...l} small />
        ))}
      </nav>
      <button
        type="button"
        onClick={onLogout}
        className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
      >
        <LogoutIcon size={16} /> Log out
      </button>
    </div>
  );
}

/** Sidebar on desktop, slide-in drawer on mobile; top header with profile. */
export function AppShell({ children, banner }: { children: React.ReactNode; banner?: React.ReactNode }) {
  const { user, logout } = useSession();
  const pathname = usePathname();
  // The drawer is open only for the page it was opened on, so navigating closes it.
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawer = drawerPath === pathname;
  const setDrawer = (open: boolean) => setDrawerPath(open ? pathname : null);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-neutral-200/80 bg-white lg:block dark:border-neutral-800 dark:bg-neutral-900">
        <Sidebar onLogout={() => void logout()} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-neutral-900/40" onClick={() => setDrawer(false)} />
          <div className="relative h-full w-64 bg-white shadow-xl dark:bg-neutral-900">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
              className="absolute right-2 top-4 rounded-md p-2 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <CloseIcon />
            </button>
            <Sidebar onLogout={() => void logout()} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-neutral-200/80 bg-white/80 px-4 backdrop-blur lg:px-8 dark:border-neutral-800 dark:bg-neutral-900/90">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawer(true)}
            className="-ml-2 rounded-md p-2 text-neutral-600 hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <MenuIcon />
          </button>
          <span className="font-semibold lg:hidden">Pani Guru</span>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm font-medium text-neutral-700 sm:inline dark:text-neutral-300">{user.name}</span>
            <Link
              href="/settings"
              aria-label="Profile and settings"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-primary-600 to-pink-400 text-sm font-semibold text-white shadow-sm ring-2 ring-white transition-shadow hover:shadow-md dark:ring-neutral-900"
            >
              {user.name.trim().charAt(0).toUpperCase() || "?"}
            </Link>
          </div>
        </header>
        {banner}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
