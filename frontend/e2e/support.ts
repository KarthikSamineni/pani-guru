import { expect, request, type Browser, type Locator, type Page } from "@playwright/test";

export const TZ = "Asia/Kolkata";
const BACKEND = process.env.E2E_BACKEND_URL ?? "http://localhost:4000";

export function todayIn(tz = TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Registers a fresh user straight against the API (a unique forwarded IP keeps
 * the register rate limit out of the way) and returns a signed-in page.
 * Cookies are host-only, so cookies from localhost:4000 also apply to :3000.
 */
export async function signedInPage(browser: Browser): Promise<Page> {
  const ip = `10.${rnd()}.${rnd()}.${rnd()}`;
  const api = await request.newContext({ baseURL: BACKEND, extraHTTPHeaders: { "X-Forwarded-For": ip } });
  const res = await api.post("/auth/register", {
    data: { name: "E2E User", email: `e2e-${Date.now()}-${rnd()}@pani-guru.test`, password: `pw-${crypto.randomUUID()}`, timezone: TZ },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const context = await browser.newContext({ storageState: await api.storageState() });
  await api.dispose();
  return context.newPage();
}

function rnd(): number {
  return Math.floor(Math.random() * 250) + 1;
}

export function card(page: Page, title: string, range: string) {
  return page.getByRole("article", { name: `${title}, ${range}` });
}

/** Sets a TimeField ("HH:MM", 24 h) for a user on the default 12-hour format. */
export async function setTime(scope: Locator, label: string, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  await scope.getByLabel(`${label} hour`).selectOption(String(h % 12 === 0 ? 12 : h % 12));
  await scope.getByLabel(`${label} minute`).selectOption(String(m).padStart(2, "0"));
  await scope.getByLabel(`${label} AM or PM`).selectOption(h >= 12 ? "PM" : "AM");
}

/** Fills the one-off / regular activity dialog and saves it. */
export async function fillActivity(page: Page, o: { title: string; start: string; end: string }) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Activity name").fill(o.title);
  await setTime(dialog, "Start time", o.start);
  await setTime(dialog, "End time", o.end);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
}

export async function addRegular(page: Page, o: { title: string; start: string; end: string }) {
  await page.goto("/activities/recurring");
  await page.getByRole("button", { name: "Add regular activity" }).first().click();
  await fillActivity(page, o);
  await expect(page.getByText(o.title, { exact: true })).toBeVisible();
}
