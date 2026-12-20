import { test } from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers.mjs";

test("compliance: log a data-principal request, verify and fulfil it", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/settings/compliance");
  await page.getByTestId("score-dpdp").waitFor();
  await page.getByRole("tab", { name: "Requests" }).click();
  await page.getByRole("button", { name: "Log a request" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Request type").selectOption("erasure");
  await d.getByLabel("Requester name").fill("Meera Pillai");
  await d.getByLabel("Email or mobile").fill("meera.pillai@example.com");
  await d.getByLabel("What they asked for").fill("Delete my account");
  await d.getByRole("button", { name: "Log request" }).click();
  const row = page.locator("tr", { hasText: "Meera Pillai" });
  await row.waitFor();
  assert.equal(await row.getAttribute("data-status"), "new");

  await row.getByRole("button", { name: /Actions for/ }).click();
  await page.getByRole("menuitem", { name: "Verify identity" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Identity verified" }).click();
  await page.waitForFunction(() => document.querySelector('tr[data-status="in_progress"]')?.textContent?.includes("Meera Pillai"));

  await row.getByRole("button", { name: /Actions for/ }).click();
  await page.getByRole("menuitem", { name: /^Fulfil/ }).click();
  const ask = page.getByRole("dialog");
  await ask.getByLabel("What was done").fill("Deleted account, marketing and support data");
  await ask.getByRole("button", { name: "Mark fulfilled" }).click();
  await page.getByRole("button", { name: /^All/ }).click();
  const done = page.locator("tr", { hasText: "Meera Pillai" });
  await done.getByText("Fulfilled").waitFor();
  assert.equal(await done.getAttribute("data-status"), "fulfilled");

  // audit log has the entries
  await go("/settings/audit");
  await page.getByText("compliance.request.fulfilled").first().waitFor();
  assert.deepEqual(errors, []);
});

test("compliance: record a breach, see the CERT-In countdown and download the report", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/settings/compliance#breaches");
  await page.getByRole("button", { name: "Record a breach" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Short title").fill("Customer list in a public Drive link");
  await d.getByLabel("What happened").fill("A sheet with customer contacts was shared with anyone who has the link.");
  await d.getByLabel("People affected (estimate)").fill("830");
  await d.getByLabel("Personal data affected").fill("Names and mobile numbers");
  await d.getByRole("button", { name: "Record breach" }).click();

  const card = page.locator('[data-testid^="breach-"]', { hasText: "Customer list in a public Drive link" });
  await card.waitFor();
  const countdown = card.getByTestId("certin-countdown");
  await countdown.waitFor();
  assert.match(await countdown.innerText(), /5h 5\dm left/);

  await card.getByRole("button", { name: "Assess" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save assessment" }).click();
  await card.getByText("Cyber incident", { exact: true }).waitFor();
  await countdown.waitFor();

  await card.getByRole("button", { name: "CERT-In report" }).click();
  const r = page.getByRole("dialog");
  await r.getByLabel("Incident type").selectOption("Data leak");
  await r.getByLabel("Systems affected").fill("Google Drive (shared sheet)");
  await r.getByLabel("Actions taken").fill("Link sharing removed; access logs pulled");
  const [download] = await Promise.all([page.waitForEvent("download"), r.getByRole("button", { name: "Download report" }).click()]);
  assert.match(download.suggestedFilename(), /cert-in-incident-report\.md$/);
  const body = await (await download.createReadStream()).toArray();
  const text = Buffer.concat(body).toString("utf8");
  assert.match(text, /Data leak/);
  assert.match(text, /Google Drive \(shared sheet\)/);
  await r.getByRole("button", { name: "Mark reported to CERT-In" }).click();
  await card.getByText("CERT-In reported").first().waitFor();
  assert.match(await countdown.innerText(), /Done/);
  assert.deepEqual(errors, []);
});

test("compliance: publish a consent notice and export the evidence index", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/settings/compliance#notices");
  await page.getByRole("button", { name: "New notice" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Notice title").fill("Kesar Rewards");
  await d.getByLabel("Purpose").fill("give you points on every order and send your balance on WhatsApp");
  await d.getByLabel("Data items").fill("Name\nMobile number\nOrder history");
  await d.getByLabel("Retention").fill("Until you leave the programme");
  await d.getByLabel("Third language").selectOption("Tamil");
  await d.getByRole("button", { name: "Preview" }).click();
  await d.getByText("This notice is available in English, Hindi, Tamil.").waitFor();
  await d.getByRole("button", { name: "Publish v1" }).click();
  const card = page.getByTestId("notice-kesar-rewards-v1");
  await card.waitFor();
  await card.getByText("Published", { exact: true }).waitFor();
  const [md] = await Promise.all([page.waitForEvent("download"), card.getByRole("button", { name: /Download Kesar Rewards/ }).click()]);
  assert.match(md.suggestedFilename(), /kesar-rewards-v1\.md$/);

  await page.getByRole("tab", { name: "Evidence" }).click();
  const stale = page.locator('[data-testid="evidence-e2"]');
  assert.equal(await stale.getAttribute("data-state"), "stale");
  await stale.getByRole("button", { name: /Mark collected/ }).click();
  assert.equal(await stale.getAttribute("data-state"), "fresh");
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export evidence index" }).click()]);
  assert.match(csv.suggestedFilename(), /evidence-index-.*\.csv$/);
  const text = Buffer.concat(await (await csv.createReadStream()).toArray()).toString("utf8");
  assert.equal(text.trim().split("\n").length, 30); // header + 29 evidence items
  assert.deepEqual(errors, []);
});

test("compliance: every tab renders on mobile without horizontal overflow", async (t) => {
  const { page, go, errors } = await open(t, { viewport: { width: 390, height: 844 } });
  await go("/settings/compliance");
  for (const name of ["Overview", "Consent notices", "Requests", "Breaches", "Evidence"]) {
    await page.getByRole("tab", { name }).click();
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${name} overflows by ${overflow}px`);
  }
  assert.deepEqual(errors, []);
});
