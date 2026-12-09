import { expect, test, type Page } from "@playwright/test";

// A package member renews from the Membership page, on the LOCAL stand-in. The grace period keeps benefits on and says so.
const PDF = Buffer.from("%PDF-1.4\n% SAMPLE - TEST RECEIPT - NOT A REAL PAYMENT\n%%EOF");
async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti)/);
}

test("grace period: benefits stay on, the notice shows, renewal charges the package only", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "grace@example.com");
  await expect(page).toHaveURL(/\/sw\/member\/dashboard/); // still a package member during the 3 days
  await expect(page.getByTestId("grace-banner")).toContainText("Una siku 3 za neema");
  await page.getByRole("link", { name: "Lipa au fanya upya kifurushi" }).click();
  await expect(page).toHaveURL(/\/sw\/member\/membership/);
  await expect(page.getByTestId("grace-line")).toBeVisible();
  const card = page.locator("#mp-payments");
  await expect(card).toContainText("Fanya upya au badilisha kifurushi");
  await card.getByLabel("Kwa mwezi").check();
  await card.getByRole("button", { name: "Chagua Hai" }).click();
  await expect(card.getByTestId("selected-amount")).toHaveText("TSh 5,000"); // no joining fee on a renewal
  await card.getByRole("button", { name: "Lipa Sasa" }).click();
  await expect(card.getByTestId("amount-due")).toHaveText("TSh 5,000");
  await card.locator('input[name="reference"]').fill("SAMPLE-RENEW-GRACE");
  await card.locator('input[name="paidOn"]').fill("2026-12-09");
  await card.locator('input[name="receipt"]').setInputFiles({ name: "r.pdf", mimeType: "application/pdf", buffer: PDF });
  await card.getByRole("button", { name: "Tuma risiti" }).click();
  await expect(card.getByText(/Risiti yako imetumwa na inasubiri uhakiki/)).toBeVisible();
});

test("an active member without grace sees no grace notice", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "tdspdev+hai@gmail.com");
  await expect(page.getByTestId("grace-banner")).toHaveCount(0);
});
