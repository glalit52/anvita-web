import { test } from "node:test";
import assert from "node:assert/strict";
import { apiCall, open, signup } from "./helpers.mjs";

/**
 * Live-mode journeys: the web app built with NEXT_PUBLIC_API_URL against a running backend.
 * Run: see README → "Running against the backend".
 */

test("auth: guarded routes redirect, sign in loads the workspace, sign out ends the session", async (t) => {
  const s = await signup("Asha Rao");
  const { page, go, errors } = await open(t);
  await go("/home");
  await page.waitForURL(/\/login\?next=%2Fhome/);
  await page.fill("#email", s.email);
  await page.fill("#password", "wrong-password-123");
  await page.click("button[type=submit]");
  await page.getByRole("alert").getByText(/incorrect/).waitFor();
  await page.fill("#password", "live-test-password");
  await page.click("button[type=submit]");
  await page.waitForURL(/\/home/);
  await page.getByText("Live Co").first().waitFor();

  await go("/login?signout=1");
  await go("/workers");
  await page.waitForURL(/\/login/);
  assert.deepEqual(errors, []);
});

test("signup in the UI creates a workspace", async (t) => {
  const { page, go } = await open(t);
  await go("/login?mode=signup");
  await page.fill("#name", "Ravi Kumar");
  await page.fill("#workspace", "Ravi Traders");
  await page.fill("#email", `ravi${Date.now()}@ravitraders.in`);
  await page.fill("#password", "ravi-password-123");
  await page.click("button[type=submit]");
  await page.waitForURL(/\/onboarding/);
  await go("/home");
  await page.getByText("Ravi Traders").first().waitFor();
});

test("chat connections require provider credentials", async () => {
  const s = await signup();
  const rejected = await apiCall(s, "POST", "/connections", { appId: "gmail" });
  assert.match(rejected.error.message, /credential|OAuth/i);
  const connections = await apiCall(s, "GET", "/connections");
  assert.ok(!connections.data.some((c) => c.appId === "gmail"));
});

test("workers: Autopilot draft is saved and Studio edits persist on the server", async (t) => {
  const s = await signup();
  const { page, go } = await open(t, s);
  await go("/workers/new?mode=describe");
  await page.locator("textarea").first().fill("Every Monday pull Shopify orders and email a summary to the ops team for approval");
  const preview = page.waitForResponse(r => r.url().endsWith("/v1/workers/draft") && r.request().method() === "POST");
  await page.getByRole("button", { name: /Generate Worker/ }).click();
  const draft = await (await preview).json();
  await page.getByRole("button", { name: /Open draft/ }).click({ timeout: 15000 });
  await page.waitForURL(/\/workers\/(?!new)/);
  const id = page.url().split("/workers/")[1];
  await page.locator(".react-flow__node").first().waitFor({ timeout: 10000 });
  const created = await apiCall(s, "GET", `/workers/${id}`);
  assert.equal(created.name, draft.name);
  assert.deepEqual(created.nodes, draft.nodes);
  assert.deepEqual(created.edges, draft.edges);
  const before = await page.locator(".react-flow__node").count();
  await page.getByRole("button", { name: /^Code/ }).first().click();
  // Debounced save: poll the API until the new node lands.
  let saved = 0;
  for (let i = 0; i < 20 && saved !== before + 1; i++) {
    await page.waitForTimeout(250);
    saved = (await apiCall(s, "GET", `/workers/${id}`)).nodes.length;
  }
  assert.equal(saved, before + 1);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator(".react-flow__node").first().waitFor({ timeout: 10000 });
  assert.equal(await page.locator(".react-flow__node").count(), before + 1);
});

test("settings: memory, members and API keys are written to the server", async (t) => {
  const s = await signup();
  const { page, go } = await open(t, s);
  await go("/memory");
  await page.getByRole("button", { name: /Add memory/ }).first().click();
  let d = page.getByRole("dialog");
  await d.locator("textarea").first().fill("Diwali dispatch cut-off is 25 October.");
  await d.getByRole("button", { name: /Save|Add/ }).last().click();
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Diwali dispatch cut-off is 25 October.").waitFor();

  await go("/settings/members");
  await page.getByRole("button", { name: /^Invite/ }).first().click();
  d = page.getByRole("dialog");
  await d.locator("input").nth(0).fill("Neha Iyer");
  await d.locator("input").nth(1).fill("neha@livetest.in");
  await d.getByRole("button", { name: /Send invite|Invite/ }).last().click();
  await page.waitForTimeout(800);
  const members = await apiCall(s, "GET", "/members");
  assert.ok(members.data.some((m) => m.email === "neha@livetest.in" && m.status === "invited"));

  await go("/settings/developers");
  await page.getByRole("button", { name: /Create API key/ }).click();
  d = page.getByRole("dialog");
  await d.locator("input").first().fill("CI pipeline");
  await d.getByRole("button", { name: /Create key/ }).click();
  const secret = await d.getByText(/anv_live_[a-z0-9]{40}/).innerText();
  const viaKey = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/v1/workers`, { headers: { authorization: `Bearer ${secret.match(/anv_live_[a-z0-9]{40}/)[0]}` } });
  assert.equal(viaKey.status, 200);
});

test("knowledge: a published Worker retrieves a stored document and records its trace", async (t) => {
  const session = await signup();
  const request = (method, path, body) => apiCall(session, method, path, body);
  const kb = await request("POST", "/knowledge-bases", { name: "Receiving procedures" });
  const passage = "Quartz shipments use bay seven at the north entrance.";
  await request("POST", `/knowledge-bases/${kb.id}/documents`, { title: "Receiving instructions", content: passage });
  const { page, go } = await open(t, session);
  await go("/knowledge");
  await page.getByPlaceholder("Ask a question your users would ask").fill("Quartz");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByText(passage, { exact: true }).waitFor();

  const worker = await request("POST", "/workers", {
    from: "blank", name: "Receiving lookup", interaction: "api",
    nodes: [
      { id: "start", kind: "trigger", title: "Request", x: 0, y: 0 },
      { id: "lookup", kind: "kb", title: "Search receiving instructions", x: 0, y: 140, config: { kb: kb.id, query: "{{ trigger.text }}" } },
      { id: "end", kind: "end", title: "Finish", x: 0, y: 280 },
    ],
    edges: [{ id: "a", source: "start", target: "lookup" }, { id: "b", source: "lookup", target: "end" }],
  });
  assert.ok(worker.id);
  const published = await request("POST", `/workers/${worker.id}/publish`, { note: "Verify receiving lookup" });
  assert.equal(published.version, 1);
  const run = await request("POST", `/workers/${worker.id}/runs`, { inputs: { text: "Quartz" } });
  assert.ok(run.id);
  let trace;
  for (let i = 0; i < 60; i++) {
    trace = await request("GET", `/runs/${run.id}/trace`);
    if (trace.status === "succeeded" || trace.status === "failed") break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(trace.status, "succeeded", trace.error);
  assert.equal(trace.nodes.find((n) => n.id === "lookup").output.results[0].passage, passage);
});
