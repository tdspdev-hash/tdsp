import { expect, test, type Page } from "@playwright/test";

// The whole membership journey on the LOCAL stand-in, one person start to finish: sign up with every detail and
// document, verify the email, apply, send the payment receipt, staff verify and approve, the member opens the dashboard.
// Synthetic values only (no real ID number). It proves what the app asks for and shows, not the database rules.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n% SAMPLE - TEST RECEIPT - NOT A REAL PAYMENT\n%%EOF");
const EMAIL = "eckysaroyd.en@gmail.com";
const MAIL_API = "http://127.0.0.1:54999/mails";

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti)/);
}

test("a new person registers with all details and documents, applies, pays, is approved and opens the dashboard", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await request.post("http://127.0.0.1:54999/reset");

  // 1. Registration form: every detail and the photograph.
  await page.goto("/sw/join");
  const next = () => page.locator("form").getByRole("button", { name: "Endelea" }).click();
  await page.getByLabel(/^Jina Kamili/).fill("Eckysaroyd Nyato");
  await page.getByLabel(/^Barua pepe/).fill(EMAIL);
  await page.getByLabel(/^Namba ya Simu/).fill("700 000 001");
  await page.getByLabel(/^Nenosiri/).first().fill("password123");
  await page.getByLabel(/^Thibitisha Nenosiri/).fill("password123");
  await page.getByRole("radio", { name: "Mwanamume" }).check();
  await page.locator("#dateOfBirth").fill("1990-01-01");
  await page.locator("input[type=file]").first().setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: PNG });
  await next();
  await page.getByRole("radio", { name: "NIDA" }).check();
  await page.locator("#idNumber").fill("19900101000000000001");
  await page.locator("#region").fill("Dar es Salaam");
  await page.locator("#district").fill("Temeke");
  await page.locator("#ward").fill("Mbagala");
  await page.getByRole("checkbox", { name: /miaka 18/ }).check();
  await next();
  await page.locator('input[name="applicantType"][value="farmer"]').check({ force: true });
  await next();
  await page.locator('input[name="membershipCategory"][value="kawaida"]').check({ force: true });
  await next();
  await next();
  await page.getByRole("checkbox", { name: /Nathibitisha kuwa taarifa/ }).check();
  await page.locator("form").getByRole("button", { name: "Tuma Ombi la Uanachama" }).click();

  // 2. Email code (the test sink stands in for the mailbox).
  await expect(page.getByRole("heading", { name: "Thibitisha barua pepe yako" })).toBeVisible();
  const mails = (await (await request.get(MAIL_API)).json()) as { to: string; text: string }[];
  const code = mails.filter((m) => m.to === EMAIL).at(-1)!.text.match(/\b\d{6}\b/)![0];
  await page.getByLabel(/^Msimbo wa tarakimu 6/).fill(code);
  await page.locator("form").getByRole("button", { name: "Thibitisha", exact: true }).click();
  await expect(page.getByText(/Hujawa mwanachama bado/)).toBeVisible();

  // 3. Verified: the photograph is uploaded and the application is sent automatically, with the details from the form.
  await expect(page.getByText(/APP-2026-TEST0001/)).toBeVisible();
  await signIn(page, EMAIL);
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  const application = page.locator("section[aria-labelledby=mb-application]");
  await expect(application.getByText("APP-2026-TEST0001")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "kamilisha taarifa za usimamizi" })).toHaveCount(0);

  // 4. Payment receipt (a sample file, never a real payment).
  const payment = page.locator("section[aria-labelledby=mb-payment]");
  await payment.locator('input[name="reference"]').fill("SAMPLE-TEST-ECKY");
  await payment.locator('input[name="amount"]').fill("10000");
  await payment.locator('input[name="paidOn"]').fill("2026-12-08");
  await payment.locator('input[name="receipt"]').setInputFiles({ name: "sample-receipt.pdf", mimeType: "application/pdf", buffer: PDF });
  await payment.getByRole("button", { name: "Tuma risiti" }).click();
  await expect(payment.getByText("Imetumwa, inasubiri uhakiki")).toBeVisible();

  // 5. Staff verify the payment and approve.
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership");
  await page.locator("li, tr").filter({ hasText: "APP-2026-TEST0001" }).filter({ visible: true }).first().getByRole("button", { name: "Pitia" }).click();
  const panel = page.getByRole("group", { name: "Pitia", exact: true }).filter({ visible: true });
  await panel.getByRole("button", { name: "Thibitisha malipo" }).click();
  await expect(panel.getByText("Imethibitishwa")).toBeVisible();
  await panel.getByRole("checkbox").check();
  await panel.locator("button[class*='btnPrimary']").last().click();
  await expect(page.getByText(/Barua pepe ya idhini imetumwa/).filter({ visible: true }).first()).toBeVisible();

  // 6. The approval email carries the PDF, and the member opens the dashboard.
  const after = (await (await request.get(MAIL_API)).json()) as { to: string; subject: string; attachments?: { content: string }[] }[];
  const approval = after.filter((m) => m.to === EMAIL && m.attachments?.length).at(-1)!;
  expect(Buffer.from(approval.attachments![0].content, "base64").toString("latin1")).toContain("TDSP/9900/2026");
  await signIn(page, EMAIL);
  await expect(page).toHaveURL(/\/sw\/member\/dashboard/);
});
