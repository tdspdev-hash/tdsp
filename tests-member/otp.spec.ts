import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Email codes owned by TDSP (migration 0019): the app SERVER generates, emails and checks them; Supabase email
// confirmation is off. The sign-up code step is covered by the join test in portal.spec.ts. In these tests the
// "SMTP" is a sink on the fake (GET /mails) and the fake plays the service-role database functions.
const FAKE = "http://127.0.0.1:54999";
type Mail = { to: string; subject: string; text: string; html?: string };
const mails = async (request: APIRequestContext) => (await (await request.get(`${FAKE}/mails`)).json()) as Mail[];
const log = async (request: APIRequestContext) => (await (await request.get(`${FAKE}/log`)).json()) as { table: string; method: string; as: string | null; body?: Record<string, unknown> }[];
const codeFrom = (m: Mail) => m.text.match(/\b\d{6}\b/)![0];
const codeField = (page: Page) => page.getByLabel(/^(Msimbo wa tarakimu 6|6-digit code)/);
const wrongCode = (real: string) => (real === "000000" ? "111111" : "000000");

test("forgot password: a code is emailed, a wrong code is refused, the right code and a new password finish it", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/sw/forgot-password");
  await page.locator("#email").fill("member@example.com");
  await page.locator("form").getByRole("button", { name: "Tuma Msimbo wa Kuweka Nenosiri" }).click();
  await expect(page.getByRole("heading", { name: "Weka msimbo wa kurejesha nenosiri" })).toBeVisible();
  await expect(page.getByText(/Kama barua pepe member@example\.com imesajiliwa/)).toBeVisible(); // neutral wording
  const sent = (await mails(request)).filter((m) => m.to === "member@example.com");
  expect(sent).toHaveLength(1);
  expect(sent[0].subject).toBe("Msimbo wa kuweka nenosiri jipya la TDSP");
  const real = codeFrom(sent[0]);

  const submit = page.locator("form").getByRole("button", { name: "Hifadhi Nenosiri Jipya" });
  await submit.click(); // nothing typed
  await expect(page.getByRole("alert").filter({ hasText: "Weka msimbo wa tarakimu 6." })).toBeVisible();
  await codeField(page).fill(real);
  await page.locator("#otp-password").fill("short");
  await page.locator("#otp-confirmPassword").fill("short");
  await submit.click();
  await expect(page.getByText("Nenosiri liwe na angalau herufi 8.")).toBeVisible();
  await page.locator("#otp-password").fill("new-password-1");
  await page.locator("#otp-confirmPassword").fill("different-1");
  await submit.click();
  await expect(page.getByText("Manenosiri hayalingani.")).toBeVisible();
  expect((await log(request)).filter((l) => l.table === "auth/admin/update-user")).toHaveLength(0); // nothing reached the database yet

  await page.locator("#otp-confirmPassword").fill("new-password-1");
  await codeField(page).fill(wrongCode(real));
  await submit.click();
  await expect(page.getByText(/Msimbo si sahihi au umeisha muda/)).toBeVisible();
  expect((await log(request)).filter((l) => l.table === "auth/admin/update-user")).toHaveLength(0); // a wrong code never changes the password

  await codeField(page).fill(real);
  await page.locator("#otp-password").fill("new-password-1");
  await page.locator("#otp-confirmPassword").fill("new-password-1");
  await submit.click();
  await expect(page.getByText("Nenosiri lako limebadilishwa. Sasa unaweza kuingia.")).toBeVisible();
  const calls = await log(request);
  expect(calls.filter((l) => l.table === "auth/admin/update-user" && l.body?.hasPassword === true)).toHaveLength(1);
  expect(JSON.stringify(calls)).not.toContain(real); // the code and the password are never logged
  expect(JSON.stringify(calls)).not.toContain("new-password-1");
});

test("forgot password: an unknown address gets the same screen and no email", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/sw/forgot-password");
  await page.locator("#email").fill("nobody.here@example.com");
  await page.locator("form").getByRole("button", { name: "Tuma Msimbo wa Kuweka Nenosiri" }).click();
  await expect(page.getByRole("heading", { name: "Weka msimbo wa kurejesha nenosiri" })).toBeVisible();
  await expect(page.getByText(/Kama barua pepe nobody\.here@example\.com imesajiliwa/)).toBeVisible();
  expect((await mails(request)).filter((m) => m.to === "nobody.here@example.com")).toEqual([]);
  await codeField(page).fill("123456");
  await page.locator("#otp-password").fill("new-password-1");
  await page.locator("#otp-confirmPassword").fill("new-password-1");
  await page.locator("form").getByRole("button", { name: "Hifadhi Nenosiri Jipya" }).click();
  await expect(page.getByText(/Msimbo si sahihi au umeisha muda/)).toBeVisible(); // the same refusal as a wrong code
});

test("forgot password: English wording, and going back to fix the email", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/en/forgot-password");
  await page.locator("#email").fill("typo@example.com");
  await page.locator("form").getByRole("button", { name: "Send Password Reset Code" }).click();
  await expect(page.getByRole("heading", { name: "Enter your recovery code" })).toBeVisible();
  await expect(page.getByRole("button", { name: /You can resend in \d+ seconds/ })).toBeDisabled();
  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(page.locator("#email")).toBeVisible();
});

test("account page: an unverified email gets a code card; the right code verifies it and submits nothing", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/sw/login");
  await page.locator("#email").fill("unverified@example.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByRole("heading", { name: "Thibitisha barua pepe yako" })).toBeVisible();
  // No code goes out until the person asks (the card does not email on its own).
  expect((await mails(request)).filter((m) => m.to === "unverified@example.com")).toEqual([]);
  // Until the person asks, the card says so honestly: no "we sent a code" claim and no code field.
  await expect(page.getByText(/bado haijathibitishwa/)).toBeVisible();
  await expect(page.getByText(/Tumetuma msimbo/)).toHaveCount(0);
  await expect(page.locator("#otp-code")).toHaveCount(0);
  await page.getByRole("button", { name: "Tuma msimbo", exact: true }).click();
  await expect(page.getByText(/Msimbo mpya umetumwa/)).toBeVisible();
  await expect(page.locator("#otp-code")).toBeVisible();
  const sent = (await mails(request)).filter((m) => m.to === "unverified@example.com");
  expect(sent).toHaveLength(1);
  await codeField(page).fill(wrongCode(codeFrom(sent[0])));
  await page.locator("form").getByRole("button", { name: "Thibitisha", exact: true }).click();
  await expect(page.getByText(/Msimbo si sahihi au umeisha muda/)).toBeVisible();
  await codeField(page).fill(codeFrom(sent[0]));
  await page.locator("form").getByRole("button", { name: "Thibitisha", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Thibitisha barua pepe yako" })).toHaveCount(0); // verified: the card is gone
  expect((await log(request)).filter((l) => l.table.includes("submit_membership_application") && l.as === "unverified@example.com")).toEqual([]);
});

test("a person whose email is already verified is not asked again", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/sw/login");
  await page.locator("#email").fill("applicant@example.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByRole("heading", { name: "Thibitisha barua pepe yako" })).toHaveCount(0);
});

test("the code step fits every screen width and keeps the controls touch-sized", async ({ page }) => {
  await page.goto("/sw/forgot-password");
  await page.locator("#email").fill("fit.check@example.com");
  await page.locator("form").getByRole("button", { name: "Tuma Msimbo wa Kuweka Nenosiri" }).click();
  await expect(page.getByRole("heading", { name: "Weka msimbo wa kurejesha nenosiri" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const sizes = await page.locator("form button, form input").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)).filter((h) => h > 0));
  for (const h of sizes) expect(h).toBeGreaterThanOrEqual(44);
  const input = await page.locator("#otp-code").boundingBox();
  expect(input!.x + input!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("the code emails follow the TDSP design: real data only, shared header and footer, both languages", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  const before = (await mails(request)).length;
  for (const [path, email] of [["/sw/forgot-password", "pending@example.com"], ["/en/forgot-password", "correction@example.com"]] as const) {
    await page.goto(path);
    await page.locator("#email").fill(email);
    await page.locator("form button[type=submit]").click();
    await expect(page.locator("#otp-code")).toBeVisible();
  }
  const sent = (await mails(request)).slice(before);
  expect(sent.map((m) => m.to)).toEqual(["pending@example.com", "correction@example.com"]);
  const allowed = new Set(["header", "footer", "icon-phone", "icon-mail", "icon-clock", "icon-shield"]);
  for (const [i, lang] of (["sw", "en"] as const).entries()) {
    const m = sent[i], html = m.html ?? "";
    expect(html, `${lang} has an HTML part`).toContain("<html");
    expect(html).toContain(`<html lang="${lang}"`);
    // The code in the boxes is the generated one (six boxes, same digits as the plain text), never a sample from the design.
    const boxes = [...html.matchAll(/class="digit"[^>]*>(\d)</g)].map((x) => x[1]).join("");
    expect(boxes).toBe(codeFrom(m));
    for (const sample of ["513881", "482915"]) expect(html).not.toContain(sample);
    // Same identity in every email: correct organisation name, the contacts from the site config, no mockup placeholders.
    expect(html).toContain("Today&#39;s Development and Skills Promotion Organization".replace("&#39;", "'"));
    for (const v of ["0689 671 666", "0784 573 600", "tdsphq@gmail.com"]) expect(html).toContain(v);
    for (const bad of ["Tanzania Development Support Programme", "info@tdsp", "tdsp.or.tz", "tdsp.org"]) expect(html, bad).not.toContain(bad);
    // Email-safe: pictures are attached (cid), nothing remote, no scripts.
    const cids = [...html.matchAll(/cid:([a-z-]+)/g)].map((x) => x[1]);
    expect(cids.length).toBeGreaterThan(0);
    for (const c of cids) expect(allowed.has(c), `unknown picture ${c}`).toBe(true);
    expect(cids).toContain("header");
    expect(cids).toContain("footer");
    for (const tagline of ["Kilimo ni biashara", "mkulima ni mwekezaji", "Farming is a business", "Farmers Value Chain"]) expect(html, tagline).not.toContain(tagline); // TDSP serves every category: no farming tagline
    expect(html).not.toMatch(/<script|src="https?:/i);
  }
});
