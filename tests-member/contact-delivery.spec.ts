import { expect, test, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";

// The Contact form emails TDSP through the app server. Here the "SMTP" is the sink on the fake (GET /mails), so the
// real message the server built can be inspected. Each project uses its own sender addresses (one fake, shared state).
const FAKE = "http://127.0.0.1:54999";
type Mail = { to: string; replyTo?: string; subject: string; text: string; html?: string };
const mails = async (r: APIRequestContext) => (await (await r.get(`${FAKE}/mails`)).json()) as Mail[];
const tag = (i: TestInfo) => i.project.name;

async function open(page: Page, path = "/sw/mawasiliano") {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.waitForTimeout(2800); // a form sent within 1.5 seconds of appearing is refused as a program
}
async function fill(page: Page, v: { name: string; email: string; subject: string; message: string }) {
  await page.locator("#mw-name").fill(v.name);
  await page.locator("#mw-email").fill(v.email);
  await page.locator("#mw-subject").selectOption(v.subject);
  await page.locator("#mw-message").fill(v.message);
}
const send = (page: Page) => page.locator("#mw-form button[type=submit], form button[type=submit]").filter({ hasText: /Tuma Ujumbe|Send Message/ }).click();

test("a valid message is emailed to TDSP in the TDSP design, and only then is it called sent", async ({ page, request }, info) => {
  const email = `wageni.${tag(info)}@example.com`;
  const before = (await mails(request)).length;
  await open(page);
  await fill(page, { name: "Asha <b>Mussa</b>", email, subject: "support", message: "Habari TDSP,\nNahitaji msaada.\n<script>alert(1)</script>" });
  await send(page);
  await expect(page.getByRole("heading", { name: "Ujumbe wako umetumwa" })).toBeVisible();
  await expect(page.getByText(/Ujumbe wako haujatumwa/)).toHaveCount(0);
  await expect(page.locator("#mw-message")).toHaveCount(0); // the form is gone: the confirmation takes its place
  await page.getByRole("button", { name: "Tuma ujumbe mwingine" }).click();
  await expect(page.locator("#mw-message")).toHaveValue(""); // and it comes back empty

  const sent = (await mails(request)).slice(before).filter((m) => m.replyTo === email);
  expect(sent).toHaveLength(1);
  const m = sent[0], html = m.html ?? "";
  expect(m.to).toBe("tdsphq@gmail.com"); // the address from the site config
  expect(m.subject).toContain("Usaidizi");
  expect(m.text).toContain("Nahitaji msaada.");
  // Same design as every TDSP email, in the page's language; the visitor's text is shown as text, never as markup.
  expect(html).toContain('<html lang="sw"');
  expect(html).toContain("Ujumbe Mpya wa Mawasiliano");
  expect(html).toContain("cid:header");
  expect(html).toContain("cid:footer");
  expect(html).toContain("0689 671 666");
  expect(html).not.toContain("<script");
  expect(html).not.toContain("<b>Mussa</b>");
  expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  expect(html).toContain("Nahitaji msaada.<br>");
  expect(html).not.toMatch(/src="https?:/i);

  // The sender gets a short confirmation: fixed wording and the subject category only, never their name or message.
  const receipts = (await mails(request)).slice(before).filter((x) => x.to === email);
  expect(receipts).toHaveLength(1);
  const r = receipts[0];
  expect(r.subject).toBe("Tumepokea ujumbe wako - TDSP");
  for (const part of [r.text, r.html ?? ""]) {
    expect(part).toContain("Usaidizi");
    for (const leaked of ["Asha", "Mussa", "Nahitaji msaada", "alert(1)"]) expect(part, leaked).not.toContain(leaked);
  }
  expect(r.html).toContain("cid:header");
  await expect(page.getByText(/barua pepe fupi ya kuthibitisha/)).toHaveCount(0); // we already moved back to the form
});

test("English page: the staff email is in English", async ({ page, request }, info) => {
  const email = `guest.${tag(info)}@example.com`;
  const before = (await mails(request)).length;
  await open(page, "/en/contact");
  await fill(page, { name: "John", email, subject: "partnership", message: "We would like to partner." });
  await send(page);
  await expect(page.getByRole("heading", { name: "Your message has been sent" })).toBeVisible();
  await expect(page.getByText("Thank you. Your message was sent to TDSP.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send another message" })).toBeVisible();
  const m = (await mails(request)).slice(before).find((x) => x.replyTo === email)!;
  expect(m.html).toContain('<html lang="en"');
  expect(m.html).toContain("New Contact Message");
  expect(m.html).toContain("cid:footer");
});

test("too early, a hidden trap filled, or too many messages: no email goes out", async ({ page, request }, info) => {
  const email = `limit.${tag(info)}@example.com`;
  const before = (await mails(request)).length;
  const count = async () => (await mails(request)).slice(before).filter((m) => m.replyTo === email).length;

  // 1. Sent at once (under 1.5 seconds after the form appeared): refused, honestly.
  await page.goto("/sw/mawasiliano");
  await fill(page, { name: "Haraka", email, subject: "general", message: "Haraka sana." });
  await send(page);
  await expect(page.getByText(/Subiri sekunde chache/)).toBeVisible();
  expect(await count()).toBe(0);

  // 2. The hidden field filled by a program: no email.
  await page.waitForTimeout(2800);
  await page.locator("#mw-website").fill("https://spam.example", { force: true });
  await send(page);
  await expect(page.getByRole("heading", { name: "Ujumbe wako umetumwa" })).toBeVisible(); // what a program is told: nothing reaches TDSP
  expect(await count()).toBe(0);
  await page.getByRole("button", { name: "Tuma ujumbe mwingine" }).click();

  // 3. Three per ten minutes per address; the fourth is refused.
  for (let i = 1; i <= 3; i++) {
    await fill(page, { name: "Mtu", email, subject: "general", message: `Ujumbe ${i}` });
    await send(page);
    await expect(page.getByRole("heading", { name: "Ujumbe wako umetumwa" })).toBeVisible();
    await page.getByRole("button", { name: "Tuma ujumbe mwingine" }).click();
  }
  expect(await count()).toBe(3);
  await fill(page, { name: "Mtu", email, subject: "general", message: "Ujumbe 4" });
  await send(page);
  await expect(page.getByText(/Umetuma ujumbe mwingi/)).toBeVisible();
  expect(await count()).toBe(3);
});

test("validation still runs first and sends nothing; a long name is refused", async ({ page, request }, info) => {
  await open(page);
  await send(page);
  await expect(page.getByText("Tafadhali andika jina lako.")).toBeVisible();
  await fill(page, { name: "x".repeat(101), email: `long.${tag(info)}@example.com`, subject: "general", message: "Jina refu." });
  await send(page);
  await expect(page.getByText("Jina lisizidi herufi 100.")).toBeVisible();
  // Only this test's address: other tests send mail to the same sink at the same time.
  expect(JSON.stringify(await mails(request))).not.toContain(`long.${tag(info)}@example.com`);
});

test("while sending a loader covers the form; then the form is replaced by a centred confirmation", async ({ page }, info) => {
  const email = `loader.${tag(info)}@example.com`;
  // Slow the send down so the loader can be seen (the server action is a POST to the page's own address).
  await page.route("**/mawasiliano", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await open(page);
  await fill(page, { name: "Neema", email, subject: "feedback", message: "Hongera kwa kazi nzuri." });
  await send(page);

  const loader = page.locator("main").getByRole("status").filter({ hasText: "Inatuma..." });
  await expect(loader).toBeVisible();
  await expect(page.locator("#mw-message")).toBeVisible(); // the form stays underneath, so the card does not jump
  expect(await page.locator("form").evaluate((f) => f.hasAttribute("inert"))).toBe(true); // it cannot be edited or sent twice meanwhile

  const heading = page.getByRole("heading", { name: "Ujumbe wako umetumwa" });
  await expect(heading).toBeVisible({ timeout: 10_000 });
  await expect(loader).toHaveCount(0);
  await expect(page.locator("#mw-name")).toHaveCount(0);
  await expect(heading).toBeFocused(); // keyboard and screen-reader users land on the confirmation
  // Centred in the card, and the page does not scroll sideways.
  const [panel, card] = [await heading.locator("xpath=..").boundingBox(), await page.locator("#mw-form").boundingBox()];
  expect(Math.abs((panel!.x + panel!.width / 2) - (card!.x + card!.width / 2))).toBeLessThan(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
