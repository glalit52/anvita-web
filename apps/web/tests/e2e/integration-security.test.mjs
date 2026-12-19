import { test } from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers.mjs";

test("kill switch pauses every integration, shows a banner and blocks app steps", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/integrations");
  const panel = page.getByTestId("integration-security");
  await panel.getByText("Credential health").waitFor();
  await panel.getByRole("button", { name: "Pause all integrations" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel(/Reason/).fill("Provider breach drill");
  await d.getByRole("button", { name: "Pause everything" }).click();
  await page.getByTestId("killswitch-banner").waitFor();

  // A Medha task that needs Shopify is blocked while paused
  await go("/home");
  await page.getByTestId("killswitch-banner").waitFor();
  await page.locator("textarea").first().fill("How many Shopify orders did we get last week?");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/chat\/t-/);
  await page.getByText(/Blocked — all integrations are paused/).waitFor({ timeout: 15000 });

  // The finished answer has a cost receipt
  await page.getByRole("button", { name: "Cost of this task" }).click({ timeout: 20000 });
  await page.getByText("Cost of this task").first().waitFor();

  await go("/integrations");
  await page.getByTestId("integration-security").getByRole("button", { name: "Release" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Release" }).click();
  await page.getByText("Integrations resumed").waitFor();
  assert.equal(await page.getByTestId("killswitch-banner").count(), 0);
  assert.deepEqual(errors, []);
});
