import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { apiCall, open, signup } from "./helpers.mjs";

test("audit: the hash chain is verified by the server", async (t) => {
  const s = await signup();
  const { page, go, errors } = await open(t, s);
  await go("/settings/audit");
  const chain = page.getByTestId("audit-chain");
  await chain.getByRole("button", { name: "Verify chain" }).click();
  await chain.getByText("Chain intact").waitFor();
  const r = await apiCall(s, "GET", "/audit/verify");
  assert.equal(r.ok, true);
  assert.match(await chain.textContent(), new RegExp(`All ${r.checked} events?`));
  assert.deepEqual(errors, []);
});

test("billing: the credit ledger lists grants and filters by direction", async (t) => {
  const s = await signup();
  const { page, go, errors } = await open(t, s);
  const ledger = await apiCall(s, "GET", "/billing/ledger");
  assert.ok(ledger.data.length > 0, "a new workspace starts with a credit grant");
  await go("/settings/billing");
  const card = page.getByTestId("credit-ledger");
  await card.getByTestId("ledger-row").first().waitFor();
  assert.equal(await card.getByTestId("ledger-row").count(), Math.min(ledger.data.length, 15));
  assert.match(await card.getByTestId("ledger-row").first().textContent(), /\+/);
  await card.getByRole("button", { name: "Used", exact: true }).click();
  const used = ledger.data.filter((e) => e.delta < 0).length;
  if (used === 0) await card.getByText("No entries of this kind.").waitFor();
  else assert.equal(await card.getByTestId("ledger-row").count(), Math.min(used, 15));
  assert.deepEqual(errors, []);
});

test("policies: the tester shows what the engine decides", async (t) => {
  const s = await signup();
  await apiCall(s, "POST", "/policies", { name: "Big voids", appliesTo: "acme.invoices.void", condition: "amount > 5000", effect: "approve", approvers: "Finance" });
  const { page, go, errors } = await open(t, s);
  await go("/settings/policies");
  const tester = page.getByTestId("policy-tester");
  await tester.getByLabel("Action").fill("acme.invoices.void");
  await tester.getByLabel("Side effect").selectOption("write");
  await tester.getByLabel("Facts the rules can check").fill("amount = 7500");
  await tester.getByRole("button", { name: "Run test" }).click();
  const decision = tester.getByTestId("policy-decision");
  await decision.getByText("Needs approval").waitFor();
  assert.match(await decision.textContent(), /Big voids.*Approver: Finance/);

  // Below the threshold the rule doesn't match and the write falls back to the default.
  await tester.getByLabel("Facts the rules can check").fill("amount = 100");
  await tester.getByRole("button", { name: "Run test" }).click();
  await decision.getByText("Allowed", { exact: true }).waitFor();
  assert.match(await decision.textContent(), /Allowed by default/);

  // Malformed facts are caught before the request.
  await tester.getByLabel("Facts the rules can check").fill("amount 7500");
  await tester.getByRole("button", { name: "Run test" }).click();
  await tester.getByRole("alert").getByText(/name = value/).waitFor();
  assert.deepEqual(errors, []);
});

test("webhooks: send a test event and see it delivered", async (t) => {
  const received = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      received.push(JSON.parse(body));
      res.writeHead(200).end("ok");
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/hook`;

  const s = await signup();
  await apiCall(s, "POST", "/webhooks", { url, events: ["run.completed"] });
  const { page, go, errors } = await open(t, s);
  await go("/settings/developers");
  await page.getByRole("button", { name: `Deliveries for ${url}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Nothing sent yet.", { exact: false }).waitFor();
  await dialog.getByRole("button", { name: "Send test event" }).click();
  const row = dialog.getByTestId("delivery-row").first();
  await row.getByText("ping").waitFor();
  await row.getByText("delivered").waitFor({ timeout: 20_000 });
  assert.match(await row.textContent(), /HTTP 200/);
  assert.equal(received.at(-1)?.type, "ping");
  assert.deepEqual(errors, []);
});
