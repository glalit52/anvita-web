import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { BASE, open, signup } from "./helpers.mjs";

/**
 * Support links from the Anvita console (`/home#support_token=…&workspace=…&name=…&expires=…`).
 * Opening a real session needs a support grant approved through the console's ops API, so these
 * cover what the client app does on its own: the hash is cleared at once, bad or expired links get
 * a clear message (no redirect loop), and whoever is signed in stays signed in.
 */

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** A support-shaped token with a signature the API won't accept. */
const fakeToken = (payload) => `${b64({ alg: "HS256" })}.${b64({ typ: "support", iss: "anvita", sub: "staff_x", ...payload })}.${"x".repeat(43)}`;
const link = (token, workspace, expires = "") => `/home#${new URLSearchParams({ support_token: token, workspace, name: "Kesar Foods", expires })}`;

test("support link: a forged token is refused and the signed-in session is kept", async (t) => {
  const s = await signup("Support Link Owner");
  const { page, errors } = await open(t, s);
  const token = fakeToken({ ws: s.workspaceId, grant: "sg_fake", exp: Math.floor(Date.now() / 1000) + 3600 });
  await page.goto(BASE + link(token, s.workspaceId), { waitUntil: "domcontentloaded" });
  // The token is out of the address bar before anything else runs.
  assert.equal(new URL(page.url()).hash, "");
  await page.getByTestId("support-link-error").getByText("This support session has ended").waitFor({ timeout: 15000 });
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("anvita-session-v1") ?? "null"));
  assert.equal(stored?.accessToken, s.accessToken);
  assert.equal(await page.evaluate(() => localStorage.getItem("anvita-staff-session-v1")), null);
  await page.getByRole("button", { name: "Continue to Medha" }).click();
  await page.getByRole("heading").first().waitFor();
  assert.equal(await page.getByTestId("support-banner").count(), 0);
  assert.deepEqual(errors, []);
});

test("support link: expired and malformed links explain themselves when nobody is signed in", async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Signed out: the sign-in redirect keeps the fragment, and /login handles it.
  const expired = fakeToken({ ws: "ws_1", grant: "sg_1", exp: Math.floor(Date.now() / 1000) - 60 });
  await page.goto(BASE + link(expired, "ws_1"), { waitUntil: "domcontentloaded" });
  await page.getByTestId("support-link-error").getByText("This support link has expired").waitFor({ timeout: 15000 });
  assert.equal(new URL(page.url()).hash, "");
  await page.getByRole("button", { name: "OK" }).click();
  assert.match(new URL(page.url()).pathname, /^\/login/);

  await page.goto(BASE + link("not-a-token", "ws_1"), { waitUntil: "domcontentloaded" });
  await page.getByTestId("support-link-error").getByText("This support link isn't valid").waitFor({ timeout: 15000 });
  assert.equal(new URL(page.url()).hash, "");
  assert.equal(await page.evaluate(() => localStorage.getItem("anvita-session-v1")), null);
  assert.deepEqual(errors, []);
});
