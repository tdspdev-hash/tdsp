import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

// The whole TWO-STAGE journey on the LOCAL stand-in, one person start to finish:
//   register (all details and the photograph) -> verify email -> pay the TSh 10,000 joining fee (receipt)
//   -> staff verify and approve (member number, limited dashboard) -> choose a package -> Pay Later -> change it
//   -> Pay Now (receipt) -> staff verify -> package active.
// Synthetic values only (no real ID number, no real payment). It proves what the app asks for and shows; the SQL rules are
// proved separately on DEV. Screenshots are written when SHOTS=1.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n% SAMPLE - TEST RECEIPT - NOT A REAL PAYMENT\n%%EOF");
const EMAIL = "eckysaroyd.en@gmail.com";
const MAIL_API = "http://127.0.0.1:54999/mails";
const SHOT_DIR = "docs/SCREENSHOTS/MEMBERSHIP-TWO-STAGE";

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti|staff)/);
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

test("two stages: joining fee, approval, free dashboard, package (pay later, then pay now), active", async ({ page, request }, info) => {
  // One person, one stand-in: the journey runs on desktop (and on the phone only when taking screenshots, one project at a time).
  test.skip(info.project.name === "tablet" || (info.project.name === "phone" && !process.env.SHOTS), "the journey shares one stand-in user");
  const shot = async (name: string) => {
    if (!process.env.SHOTS) return;
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/${info.project.name}-${name}.png`, fullPage: true });
  };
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
  await page.locator("#idDocument").setInputFiles({ name: "nida.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% SYNTHETIC ID DOCUMENT - NOT A REAL ID\n%%EOF") });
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
  await page.getByRole("checkbox", { name: /Ninakubali/ }).check();
  await page.locator("form").getByRole("button", { name: "Tuma Ombi la Uanachama" }).click();

  // 2. Email code (the test sink stands in for the mailbox).
  await expect(page.getByRole("heading", { name: "Thibitisha barua pepe yako" })).toBeVisible();
  const mails = (await (await request.get(MAIL_API)).json()) as { to: string; text: string }[];
  const code = mails.filter((m) => m.to === EMAIL).at(-1)!.text.match(/\b\d{6}\b/)![0];
  await page.getByLabel(/^Msimbo wa tarakimu 6/).fill(code);
  await page.locator("form").getByRole("button", { name: "Thibitisha", exact: true }).click();
  // The code step signs the person in: they land on their account with no second login, the application already sent.
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByText(/APP-2026-TEST0001/)).toBeVisible();

  // 3. Stage 1: the joining fee. Shown, never typed; a receipt is not a payment until staff verify it.
  const joining = page.locator("section[aria-labelledby=mb-payment]");
  await expect(joining.getByRole("heading", { name: "Ada ya Kujiunga" })).toBeVisible();
  await expect(joining.getByText(/TSh 10,000, inalipwa mara moja tu/)).toBeVisible();
  await expect(joining.getByTestId("amount-due")).toHaveText("TSh 10,000");
  await expect(joining.locator('input[name="amount"]')).toHaveCount(0);
  await expect(page.locator("section[aria-labelledby=mb-package]")).toHaveCount(0); // applicants cannot choose a package
  await shot("1-joining-fee");
  await joining.locator('input[name="reference"]').fill("SAMPLE-JOIN-ECKY");
  await joining.locator('input[name="paidOn"]').fill("2026-12-08");
  await joining.locator('input[name="receipt"]').setInputFiles({ name: "sample-receipt.pdf", mimeType: "application/pdf", buffer: PDF });
  await joining.getByRole("button", { name: "Tuma risiti" }).click();
  await expect(joining.getByText("Imetumwa, inasubiri uhakiki")).toBeVisible();
  await shot("2-joining-receipt-sent");

  // 4. Staff verify the joining fee and approve the registration.
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership");
  await page.locator("li, tr").filter({ hasText: "APP-2026-TEST0001" }).filter({ visible: true }).first().getByRole("link", { name: "Pitia" }).click(); // Review is its own page now: applicant, documents, receipts and the decision
  await page.waitForURL(/\/staff\/membership\/app-|\/staff\/membership\/[0-9a-f-]+$/);
  const panel = page.locator("main");
  await expect(panel.getByText("Ada ya kujiunga (mara moja)").first()).toBeVisible();
  await expect(panel.getByText(/Kuthibitisha ada ya kujiunga hakuthibitishi kifurushi chochote/)).toBeVisible();
  await panel.getByRole("button", { name: "Thibitisha malipo" }).click();
  await expect(panel.getByText("Imethibitishwa")).toBeVisible();
  await panel.getByRole("checkbox").check();
  await panel.locator("button[class*='btnPrimary']").last().click();
  await expect(page.getByText(/Barua pepe ya idhini imetumwa/).filter({ visible: true }).first()).toBeVisible();

  // 5. Registered member, no package: the limited dashboard. Package benefits and member pages stay closed.
  await signIn(page, EMAIL);
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Hujachagua Kifurushi");
  await expect(page.getByText("TDSP/9900/2026")).toBeVisible();
  await expect(page.getByText("Imethibitishwa").first()).toBeVisible();
  await expect(page.getByText(/bado zinasubiri uthibitisho wa TDSP/).first()).toBeVisible(); // no invented benefits
  for (const p of ["/sw/member/dashboard", "/sw/member/markets", "/sw/member/jobs"]) {
    await page.goto(p);
    await expect(page).toHaveURL(/\/sw\/akaunti$/);
  }
  expect(await noOverflow(page)).toBe(true);
  const packages = page.locator("section[aria-labelledby=mb-package]");
  await expect(packages.locator("article")).toHaveCount(3);
  await expect(packages.locator('article[data-category="hai"]')).toContainText("TSh 5,000");
  await expect(packages.locator('article[data-category="hai"]')).toContainText("TSh 50,000");
  await expect(packages.locator('article[data-category="premium"]')).toContainText("TSh 10,000");
  await expect(packages.locator('article[data-category="premium"]')).toContainText("TSh 100,000");
  await expect(packages.locator('article[data-category="kawaida"]')).toContainText("TSh 2,000");
  await expect(packages.locator('article[data-category="kawaida"]')).toContainText("TSh 20,000");
  await shot("3-free-dashboard");

  // 6. Stage 2: choose Hai monthly, then Pay Later. Nothing is paid, charged or activated.
  const submitsBefore = ((await (await request.get("http://127.0.0.1:54999/log")).json()) as { table: string }[]).filter((l) => l.table === "rpc/submit_membership_payment").length;
  await packages.getByLabel("Kwa mwezi").check();
  await packages.getByRole("button", { name: "Chagua Hai" }).click();
  await expect(packages.getByTestId("selected-amount")).toHaveText("TSh 5,000");
  await expect(packages.getByText(/TSh 60,000 kwa mwaka, zaidi ya TSh 10,000/)).toBeVisible();
  await shot("4-confirm-monthly");
  await packages.getByRole("button", { name: "Lipa Baadaye" }).click();
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Kifurushi Kimechaguliwa, Hakijalipiwa");
  await expect(packages.getByText("Linasubiri malipo")).toBeVisible();
  await shot("5-pay-later-saved");
  const submitsAfter = ((await (await request.get("http://127.0.0.1:54999/log")).json()) as { table: string }[]).filter((l) => l.table === "rpc/submit_membership_payment").length;
  expect(submitsAfter).toBe(submitsBefore); // pay later created no payment
  await page.reload();
  await expect(packages.getByText("Linasubiri malipo")).toBeVisible(); // it is still there on the next visit

  // 7. Change the package, then Pay Now: the amount follows the new choice and is not typed.
  await packages.getByRole("button", { name: "Badilisha kifurushi" }).click();
  await packages.getByLabel("Kwa mwaka").check();
  await packages.getByRole("button", { name: "Chagua Premium" }).click();
  await expect(packages.getByTestId("selected-amount")).toHaveText("TSh 100,000");
  await packages.getByRole("button", { name: "Lipa Sasa" }).click();
  await expect(packages.getByTestId("amount-due")).toHaveText("TSh 100,000");
  await expect(packages.locator('input[name="amount"]')).toHaveCount(0);
  await packages.locator('input[name="reference"]').fill("SAMPLE-PKG-ECKY");
  await packages.locator('input[name="paidOn"]').fill("2026-12-09");
  await packages.locator('input[name="receipt"]').setInputFiles({ name: "sample-receipt.pdf", mimeType: "application/pdf", buffer: PDF });
  await packages.getByRole("button", { name: "Tuma risiti" }).click();
  await expect(packages.getByText(/Risiti yako imetumwa na inasubiri uhakiki/)).toBeVisible();
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Risiti Inasubiri Uhakiki");
  await expect(packages.getByRole("button", { name: /Badilisha|Lipa/ })).toHaveCount(0); // locked while under review
  await shot("6-package-receipt-pending");

  // 8. Staff verify the PACKAGE payment from the queue, separately from the joining fee.
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/payments");
  const queue = page.getByTestId("payment-queue");
  const mine = queue.locator("li, tr").filter({ hasText: "Eckysaroyd Nyato" }).filter({ hasText: "Kifurushi: Premium" }).filter({ visible: true }).first(); // the joining fee verified earlier is listed too; other tests may have receipts waiting too
  await expect(mine).toContainText("Kifurushi: Premium");
  await expect(mine).toContainText("100,000");
  await shot("7-staff-queue");
  await mine.getByRole("button", { name: "Fungua" }).click(); // the payment opens in a modal: facts, receipt, decision
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Kifurushi: Premium, Kwa mwaka");
  await modal.getByRole("button", { name: "Thibitisha malipo" }).click();
  await expect(modal.getByRole("status")).toContainText("Imethibitishwa");

  // 9. Package active only now: the member dashboard opens, and the approval document is available.
  await signIn(page, EMAIL);
  await expect(page).toHaveURL(/\/sw\/member\/dashboard/);
  await shot("8-active-dashboard");
  await page.goto("/sw/member/membership");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Pakua uthibitisho wa uanachama (PDF)" }).click();
  expect((await download).suggestedFilename()).toBe("uthibitisho-wa-uanachama.pdf");
});
