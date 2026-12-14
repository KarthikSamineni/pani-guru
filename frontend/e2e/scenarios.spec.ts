import { expect, test } from "@playwright/test";
import { addDays, addRegular, card, fillActivity, setTime, signedInPage, todayIn } from "./support";

const SIX_TO_SEVEN = "6:00 AM – 7:00 AM";

test("Scenario 1: a regular activity appears tomorrow and next week", async ({ browser }) => {
  const page = await signedInPage(browser);
  await addRegular(page, { title: "Morning walk", start: "06:00", end: "07:00" });

  const today = todayIn();
  for (const date of [addDays(today, 1), addDays(today, 7)]) {
    await page.goto(`/schedule?date=${date}`);
    await expect(card(page, "Morning walk", SIX_TO_SEVEN)).toBeVisible();
  }
});

test("Scenario 2: moving one day does not change the next day", async ({ browser }) => {
  const page = await signedInPage(browser);
  await addRegular(page, { title: "Exercise", start: "06:00", end: "07:00" });
  const day = addDays(todayIn(), 5);

  await page.goto(`/schedule?date=${day}`);
  await page.getByRole("button", { name: "More actions for Exercise" }).click();
  await page.getByRole("menuitem", { name: "Move to another time" }).click();
  const dialog = page.getByRole("dialog");
  await setTime(dialog, "Start time", "07:00");
  await setTime(dialog, "End time", "08:00");
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
  await expect(card(page, "Exercise", "7:00 AM – 8:00 AM")).toBeVisible();

  await page.goto(`/schedule?date=${addDays(day, 1)}`);
  await expect(card(page, "Exercise", SIX_TO_SEVEN)).toBeVisible();
});

test("Scenario 4: daily report counts completed, skipped and pending", async ({ browser }) => {
  const page = await signedInPage(browser);
  // Today, so the report covers it. Separate hours avoid overlap warnings.
  await page.goto(`/schedule?date=${todayIn()}`);
  const names = ["Task A", "Task B", "Task C", "Task D", "Task E"];
  for (const [i, title] of names.entries()) {
    await page.getByRole("button", { name: "Add activity" }).first().click();
    const h = String(13 + i).padStart(2, "0");
    await fillActivity(page, { title, start: `${h}:00`, end: `${h}:30` });
  }
  for (const title of names.slice(0, 3)) {
    await page.getByRole("button", { name: `Complete ${title}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Complete", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  }
  await page.getByRole("button", { name: "More actions for Task D" }).click();
  await page.getByRole("menuitem", { name: "Skip" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto("/reports");
  const main = page.getByRole("main");
  await expect(main.getByText("3 of 5 activities")).toBeVisible();
  await expect(main.getByText("60%", { exact: true })).toBeVisible();
  const tile = (label: string) => main.locator("div", { has: page.getByText(label, { exact: true }) }).last();
  await expect(tile("Skipped")).toContainText("1");
  await expect(tile("Not done")).toContainText("1");
});

test("Scenario 5: editing a regular activity keeps history and updates upcoming days", async ({ browser }) => {
  const page = await signedInPage(browser);
  await addRegular(page, { title: "Reading", start: "06:00", end: "07:00" });
  const today = todayIn();

  // Today's occurrence becomes history: completed.
  await page.goto(`/schedule?date=${today}`);
  await page.getByRole("button", { name: "Complete Reading" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Complete", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto("/activities/recurring");
  await page.getByRole("button", { name: "Actions for Reading" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await setTime(dialog, "Start time", "20:00");
  await setTime(dialog, "End time", "21:00");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.goto(`/schedule?date=${today}`);
  await expect(card(page, "Reading", SIX_TO_SEVEN)).toBeVisible();
  await page.goto(`/schedule?date=${addDays(today, 3)}`);
  await expect(card(page, "Reading", "8:00 PM – 9:00 PM")).toBeVisible();
});

// Scenario 3 (pause/resume/stop totals) depends on the server clock; it is
// covered with a controllable clock in backend/test/time-tracking.e2e-spec.ts.

test("Activities without a time go to Anytime and can get a time later", async ({ browser }) => {
  const page = await signedInPage(browser);
  await page.goto(`/schedule?date=${todayIn()}`);
  await page.getByRole("button", { name: "Add activity" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Activity name").fill("Pay electricity bill");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText("Anytime · no set time")).toBeVisible();
  await expect(card(page, "Pay electricity bill", "Anytime")).toBeVisible();

  await card(page, "Pay electricity bill", "Anytime").getByRole("button", { name: "Add time" }).click();
  await setTime(dialog, "Start time", "18:00");
  await setTime(dialog, "End time", "18:15");
  await dialog.getByRole("button", { name: "Set time", exact: true }).click();
  await expect(card(page, "Pay electricity bill", "6:00 PM – 6:15 PM")).toBeVisible();
  await expect(page.getByText("Anytime · no set time")).toBeHidden();
});

test("Load regular activities brings back one deleted from today", async ({ browser }) => {
  const page = await signedInPage(browser);
  await addRegular(page, { title: "Yoga", start: "06:00", end: "07:00" });

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "More actions for Yoga" }).click();
  await page.getByRole("menuitem", { name: "Delete from this day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(card(page, "Yoga", SIX_TO_SEVEN)).toBeHidden();

  await page.getByRole("button", { name: "Load regular activities" }).click();
  await expect(page.getByText("Loaded 1 regular activity.")).toBeVisible();
  await expect(card(page, "Yoga", SIX_TO_SEVEN)).toBeVisible();

  await page.getByRole("button", { name: "Load regular activities" }).click();
  await expect(page.getByText("Everything from your regular schedule is already on this day.")).toBeVisible();
});

test("An inactive regular activity can be deleted permanently", async ({ browser }) => {
  const page = await signedInPage(browser);
  await addRegular(page, { title: "Old habit", start: "06:00", end: "07:00" });

  await page.getByRole("button", { name: "Actions for Old habit" }).click();
  await expect(page.getByRole("menuitem", { name: "Delete permanently" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Deactivate", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Inactive" })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Old habit" }).click();
  await expect(page.getByRole("menuitem", { name: "Reactivate" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Delete permanently" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete permanently", exact: true }).click();
  await expect(page.getByText("Regular activity deleted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Actions for Old habit" })).toHaveCount(0);
});
