import { test } from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers.mjs";

test("jobs: answer a pending decision, create a Job and get a check-in", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/jobs");
  const card = page.getByTestId("job-job-diwali-leads");
  await card.getByText("Needs you").waitFor();
  await card.click();
  await page.waitForURL(/\/jobs\/job-diwali-leads/);
  await page.getByRole("button", { name: "Free custom branding on 100+ hampers" }).click();
  await page.getByText(/You chose: Free custom branding/).waitFor();
  await page.getByText("Working").first().waitFor();

  await go("/jobs");
  await page.getByRole("button", { name: "New Job" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Goal").fill("Hire a Brand Manager: screen applicants and line up 5 final interviews by month end");
  await d.getByText("Medha's draft plan").waitFor();
  await d.getByRole("button", { name: "Start Job" }).click();
  await page.waitForURL(/\/jobs\/job-/);
  await page.getByText(/Started\. Here's my plan/).waitFor();
  await page.getByRole("button", { name: "Ask for an update" }).click();
  await page.getByText(/Finished “Agree the job description/).waitFor();

  await page.reload({ waitUntil: "networkidle" });
  await page.getByText(/Finished “Agree the job description/).waitFor();
  assert.deepEqual(errors, []);
});
