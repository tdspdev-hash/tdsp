import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Receipt upload, verification, approval, email and document against the LOCAL stand-in. It proves what the app asks
// for and shows, not Row Level Security or the SQL of migration 0022 (those need the DEV run).
async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti|staff)/);
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const SAMPLE = Buffer.from("%PDF-1.4\n% SAMPLE - TEST RECEIPT - NOT A REAL PAYMENT\n%%EOF");

test("receipt: upload, refuse early approval, verify, approve, email and document", async ({ page, request }, info: TestInfo) => {
  const k = { phone: 1, tablet: 2, desktop: 3 }[info.project.name as "phone"];
  const email = `receipt${k}@example.com`;
  await signIn(page, email);
  await page.goto("/sw/akaunti");
  const send = page.getByRole("button", { name: "Tuma risiti" });
  await send.click();
  await expect(page.getByText(/Jaza namba ya muamala/)).toBeVisible();
  await page.locator('input[name="reference"]').fill(`SAMPLE-TEST-${k}`);
  await expect(page.locator('input[name="amount"]')).toHaveCount(0); // the amount is never typed: the database works it out
  await expect(page.getByTestId("amount-due")).toHaveText("TSh 10,000");
  await page.locator('input[name="paidOn"]').fill("2026-12-01");
  await page.locator('input[name="receipt"]').setInputFiles({ name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await send.click();
  await expect(page.getByText(/Chagua faili la PDF/)).toBeVisible();
  await page.locator('input[name="receipt"]').setInputFiles({ name: "sample.pdf", mimeType: "application/pdf", buffer: SAMPLE });
  await send.click();
  await expect(page.getByText("Imetumwa, inasubiri uhakiki")).toBeVisible();
  await expect(send).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);

  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership");
  await page.locator("li, tr").filter({ hasText: `APP-2026-R00${k}` }).filter({ visible: true }).first().getByRole("button", { name: "Pitia" }).click();
  const row = page.getByRole("group", { name: "Pitia", exact: true }).filter({ visible: true }); // card on phones, table panel on desktop
  await expect(row.getByText(`SAMPLE-TEST-${k}`)).toBeVisible();
  await row.getByRole("checkbox").check();
  await row.locator("button[class*='btnPrimary']").last().click();
  await expect(row.getByText("Risiti ya malipo bado haijathibitishwa.")).toBeVisible();
  await row.getByRole("button", { name: "Andaa risiti" }).click();
  await expect(row.getByRole("link", { name: /Fungua faili/ })).toBeVisible();
  await row.getByRole("button", { name: "Thibitisha malipo" }).click();
  await expect(row.getByText("Imethibitishwa")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await row.locator("button[class*='btnPrimary']").last().click();
  await expect(page.getByText(/Namba ya uanachama: .*Barua pepe ya idhini imetumwa\./).filter({ visible: true }).first()).toBeVisible();

  const mails = (await (await request.get("http://127.0.0.1:54999/mails")).json()) as { to: string; attachments?: { content: string }[] }[];
  const mail = mails.filter((m) => m.to === email).at(-1);
  expect(Buffer.from(mail!.attachments![0].content, "base64").toString("latin1")).toContain("TDSP/9900/2026");

  // Approved with the joining fee only: a registered member with no package, on the limited dashboard.
  await signIn(page, email);
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Hujachagua Kifurushi");
});

test("the approval document is not served to a visitor or an applicant", async ({ page }) => {
  expect((await page.request.get("/sw/member/membership/letter")).status()).toBe(404);
  await signIn(page, "rejected@example.com");
  expect((await page.request.get("/sw/member/membership/letter")).status()).toBe(404);
});
