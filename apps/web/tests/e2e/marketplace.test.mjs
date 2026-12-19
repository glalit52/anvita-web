import { test } from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers.mjs";

test("marketplace (demo): search, details, install creates Workers, uninstall removes drafts", async (t) => {
  const { page, go, errors } = await open(t);
  await go("/marketplace");
  await page.getByLabel("Search marketplace").fill("CERT-In");
  const pack = page.getByTestId("pack-security");
  await pack.waitFor();
  assert.equal(await page.getByTestId("pack-hr").count(), 0, "search filters packs");
  await page.getByLabel("Search marketplace").fill("");

  await pack.getByRole("button", { name: /details/ }).click();
  await pack.getByText("Guardrails").waitFor();
  await pack.getByText("Incident Response Coordinator").first().waitFor();

  await pack.getByRole("button", { name: "Install Cyber Security" }).click();
  await page.getByText(/Cyber Security installed — 5 AI Employees/).waitFor();
  await go("/workers");
  await page.getByText("Phishing Response Analyst").first().waitFor();
  await go("/settings/policies");
  await page.getByText("Containment needs security lead approval").first().waitFor();

  await go("/marketplace");
  await page.getByRole("button", { name: "Uninstall Cyber Security" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Uninstall" }).click();
  await page.getByText(/Cyber Security uninstalled — 5 drafts removed/).waitFor();
  await go("/workers");
  assert.equal(await page.getByText("Phishing Response Analyst").count(), 0);
  assert.deepEqual(errors, []);
});

test("marketplace (demo): a starter task opens a Medha chat", async (t) => {
  const { page, go } = await open(t);
  await go("/marketplace");
  const pack = page.getByTestId("pack-tax");
  await pack.getByRole("button", { name: /details/ }).click();
  await pack.getByRole("button", { name: /Reconcile this month's purchase register/ }).click();
  await page.waitForURL(/\/chat\/t-/);
  await page.getByText("Reconcile this month's purchase register with GSTR-2B").first().waitFor();
});
