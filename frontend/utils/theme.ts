import type { Theme } from "@/types/user";

/** Applies a theme preference to <html> and remembers it for the pre-paint script. */
export function applyTheme(theme: Theme): void {
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // storage unavailable (private mode); still apply for this page
  }
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
