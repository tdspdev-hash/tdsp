import { expect, test, type Page } from "@playwright/test";

// The limited dashboard of a registered member with no active package, on the LOCAL stand-in.
async function signIn(page: Page, email: string, lang = "sw") {
  await page.context().clearCookies();
  await page.goto(`/${lang}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").locator("button[type=submit]").click();
  await page.waitForURL(/\/(sw|en)\/(member\/dashboard|akaunti|account)/);
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

test("free member: three sections, package cards from the database, no member pages", async ({ page }) => {
  await signIn(page, "free@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByRole("heading", { name: "Uanachama Wangu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Historia ya malipo" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Arifa", exact: true })).toBeVisible();
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Hujachagua Kifurushi");
  await expect(page.locator("section[aria-labelledby=mb-package] article")).toHaveCount(3);
  // The server refuses member pages: every one goes back to the account page.
  for (const p of ["dashboard", "markets", "jobs", "training", "documents", "service-requests", "membership", "notifications"]) {
    await page.goto(`/sw/member/${p}`);
    await expect(page).toHaveURL(/\/sw\/akaunti$/);
  }
  expect(await noOverflow(page)).toBe(true);
});

test("pay later is saved and shown again; continue payment shows the exact amount", async ({ page }) => {
  await signIn(page, "selected@example.com");
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Kifurushi Kimechaguliwa, Hakijalipiwa");
  const section = page.locator("section[aria-labelledby=mb-package]");
  await expect(section).toContainText("Hai");
  await expect(section).toContainText("TSh 5,000");
  await section.getByRole("button", { name: "Endelea na malipo" }).click();
  await expect(section.getByTestId("amount-due")).toHaveText("TSh 5,000");
  await expect(section.locator('input[name="amount"]')).toHaveCount(0);
});

test("lapsed package: account, number and the way back are kept", async ({ page }) => {
  await signIn(page, "lapsed@example.com");
  await expect(page.getByTestId("free-status")).toHaveText("Mwanachama Aliyesajiliwa: Kifurushi Kimeisha");
  await expect(page.getByText(/Kifurushi chako kiliisha tarehe .*2026\. Akaunti, namba na historia yako vimehifadhiwa\. Lipa ili kuendelea\./)).toBeVisible();
  await expect(page.getByText("TDSP/0001/2026")).toBeVisible();
  await expect(page.locator("section[aria-labelledby=mb-package] article")).toHaveCount(3);
  await page.goto("/sw/member/dashboard");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
});

test("English: statuses and amounts", async ({ page }) => {
  await signIn(page, "free@example.com", "en");
  await expect(page.getByTestId("free-status")).toHaveText("Registered Member: No Package Selected");
  const hai = page.locator('article[data-category="hai"]');
  await expect(hai).toContainText("Monthly: TSh 5,000");
  await expect(hai).toContainText("Yearly: TSh 50,000");
  await page.getByLabel("Monthly").check();
  await page.getByRole("button", { name: "Choose Premium" }).click();
  await expect(page.getByTestId("selected-amount")).toHaveText("TSh 10,000");
  await expect(page.getByText(/Paying monthly, you pay TSh 120,000 by the end of the year, TSh 20,000 more/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Pay Now" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pay Later" })).toBeVisible();
});

test("applicant cannot choose a package or pay one", async ({ page }) => {
  await signIn(page, "pending@example.com");
  await expect(page.locator("section[aria-labelledby=mb-package]")).toHaveCount(0);
  await expect(page.getByTestId("free-status")).toHaveCount(0);
});
