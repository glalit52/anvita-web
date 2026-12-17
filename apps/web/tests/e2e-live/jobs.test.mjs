import { test } from "node:test";
import assert from "node:assert/strict";
import { apiCall, open, signup } from "./helpers.mjs";

test("a conversation can be tracked, completed and reopened across reloads", async t => {
  const session = await signup();
  const thread = await apiCall(session, "POST", "/threads", { title: "Dispatch review" });
  const { page, go, errors } = await open(t, session);
  await go("/chat/" + thread.id);
  await page.getByRole("link", { name: "Track job" }).click();
  await page.waitForFunction(id => document.querySelector('select[name="thread"]')?.value === id, thread.id);
  await page.getByRole("button", { name: "Track job" }).click();
  await page.getByRole("button", { name: "Complete", exact: true }).click();
  await page.getByText("Completed (1)", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("Completed (1)", { exact: true }).click();
  await page.getByRole("button", { name: "Reopen", exact: true }).click();
  await page.getByText("Active (1)", { exact: true }).waitFor();
  const { data } = await apiCall(session, "GET", "/jobs");
  assert.equal(data[0].id, thread.id);
  assert.equal(data[0].completedAt, null);
  assert.deepEqual(errors, []);
});
