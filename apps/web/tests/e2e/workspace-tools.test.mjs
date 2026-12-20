import { test } from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers.mjs";

test("limits per person stop Medha when someone is over", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/settings/billing");
  const card = page.getByTestId("member-limits");
  await card.getByLabel("Limit for Priya Sharma").fill("1000");
  await card.getByRole("button", { name: "Save limits" }).click();
  await page.getByText("Limits per person saved").waitFor();
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.getByTestId("member-limits").getByLabel("Limit for Priya Sharma").inputValue(), "1000");

  await go("/home");
  await page.locator("textarea").first().fill("Summarise this week's sales");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/chat\/t-/);
  await page.getByText(/monthly limit, so I haven't started this/).waitFor({ timeout: 10000 });
  assert.deepEqual(errors, []);
});

test("a second account can be connected and made the default", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/integrations");
  await page.getByRole("button", { name: /^Manage / }).first().click();
  const acc = page.getByTestId("connection-accounts");
  await acc.getByRole("button", { name: "Add another account" }).click();
  await acc.getByLabel("Account to connect").fill("accounts@kesarfoods.in");
  await acc.getByRole("button", { name: /^Sign in with/ }).click();
  await page.getByText("accounts@kesarfoods.in connected").waitFor();
  await acc.getByRole("button", { name: "Make accounts@kesarfoods.in the default" }).click();
  await acc.getByText("Default", { exact: true }).waitFor();
  assert.equal(await acc.getByRole("button", { name: "Make accounts@kesarfoods.in the default" }).count(), 0);
  assert.deepEqual(errors, []);
});

test("files library lists artifacts from chats", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/files");
  const n = await page.getByTestId("file-row").count();
  assert.ok(n >= 1, "expected seeded files");
  await page.getByTestId("file-row").first().getByRole("button").first().click();
  await page.getByLabel("Search files").fill("zzzz-no-match");
  await page.getByText("No files match").waitFor();
  assert.deepEqual(errors, []);
});

test("schedules: create, run now and pause", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/schedules");
  await page.getByTestId("upcoming").waitFor();
  const before = await page.getByTestId("schedule-row").count();
  await page.getByRole("button", { name: "New scheduled task" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("What should Medha do?").fill("Send me yesterday's sales by channel and stuck orders");
  await d.getByLabel("Repeat").selectOption("weekly");
  await d.getByLabel("Day", { exact: true }).selectOption("1");
  await d.getByRole("button", { name: "Schedule it" }).click();
  await page.getByText(/Scheduled — first run/).waitFor();
  assert.equal(await page.getByTestId("schedule-row").count(), before + 1);
  await page.getByTestId("schedule-row").first().getByText("Every Monday at 09:00").waitFor();
  await page.getByTestId("schedule-row").first().getByRole("switch").click();
  await page.getByText("Schedule paused").waitFor();
  await page.getByTestId("schedule-row").first().getByRole("button", { name: /^Run now/ }).click();
  await page.waitForURL(/\/chat\/t-/);
  assert.deepEqual(errors, []);
});
