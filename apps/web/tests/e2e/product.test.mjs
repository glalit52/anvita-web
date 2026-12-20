import { test } from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers.mjs";

test("model picker persists and scales the plan estimate", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/home");
  await page.getByRole("button", { name: "Model: Auto" }).click();
  await page.getByRole("menuitemradio", { name: /Precise/ }).click();
  await page.getByRole("button", { name: "Model: Precise" }).waitFor();
  await page.locator("textarea").first().fill("Summarise our cash position this month");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/chat\/t-/);
  await page.getByText("Plan", { exact: true }).first().waitFor({ timeout: 15000 });
  await page.getByText("Precise", { exact: true }).first().waitFor();
  // The choice sticks for the next message
  await page.getByRole("button", { name: "Model: Precise" }).waitFor();
  assert.deepEqual(errors, []);
});

test("new MCP servers wait for admin review", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/integrations");
  await page.getByRole("button", { name: "Add MCP server" }).first().click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Name").fill("Warehouse inventory");
  await d.getByLabel("Server URL").fill("https://mcp.warehouse.example.com/sse");
  // Default auth is OAuth, which needs no token to test in demo mode
  await d.getByRole("button", { name: "Test connection" }).click();
  await d.getByRole("button", { name: "Add server" }).click({ timeout: 10000 });
  await page.getByText(/sent for admin review/).waitFor();
  await page.getByText("Pending review").waitFor();
  await page.getByRole("button", { name: "Approve Warehouse inventory" }).click();
  await page.getByText(/Warehouse inventory approved/).waitFor();
  assert.equal(await page.getByText("Pending review").count(), 0);

  // Turning the gate off adds servers straight away
  await page.getByRole("switch", { name: "Require admin review for new MCP servers" }).click();
  await page.getByRole("button", { name: "Add MCP server" }).first().click();
  await d.getByLabel("Name").fill("Ledger tools");
  await d.getByLabel("Server URL").fill("https://mcp.ledger.example.com/sse");
  await d.getByRole("button", { name: "Test connection" }).click();
  await d.getByRole("button", { name: "Add server" }).click({ timeout: 10000 });
  await page.getByText(/Ledger tools added/).waitFor();
  assert.equal(await page.getByText("Pending review").count(), 0);
  assert.deepEqual(errors, []);
});

test("worker overview shows ROI that follows the hourly cost", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/workers/support?tab=overview");
  const roi = page.getByTestId("worker-roi");
  await roi.waitFor();
  const before = await roi.getByText("Value created").locator("..").innerText();
  await roi.getByLabel("Loaded cost of an hour of staff time").fill("1200");
  await page.waitForFunction((b) => {
    const el = document.querySelector('[data-testid="worker-roi"]');
    return el && !el.textContent.includes(b.split("\n").pop());
  }, before);
  assert.deepEqual(errors, []);
});

test("what's new clears the sidebar dot", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/home");
  await page.getByLabel("New updates").first().waitFor();
  await go("/whats-new");
  await page.getByRole("heading", { name: "What's new" }).waitFor();
  assert.ok((await page.getByTestId("changelog-entry").count()) >= 5);
  await page.waitForFunction(() => !document.querySelector('[aria-label="New updates"]'));
  assert.deepEqual(errors, []);
});

test("Medha's email address can be tested from Settings", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/settings/channels");
  await page.getByText(/medha@.*\.anvita\.ai/).first().waitFor();
  await page.getByRole("button", { name: "Send a test email" }).click();
  await page.waitForURL(/\/chat\/t-/, { timeout: 10000 });
  assert.deepEqual(errors, []);
});

test("a support link from the staff console starts a read-only session and hides the token", async (t) => {
  const { page, go } = await open(t);
  const expires = new Date(Date.now() + 3_600_000).toISOString();
  await go(`/home#support_token=tok_test&workspace=ws_test&name=Nilgiri%20Pharma&expires=${encodeURIComponent(expires)}`);
  await page.getByTestId("support-banner").getByText(/viewing Nilgiri Pharma read-only/).waitFor();
  assert.ok(!page.url().includes("support_token"));
});
