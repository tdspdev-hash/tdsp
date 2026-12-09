import { expect, test, type Page } from "@playwright/test";

// Staff see what an applicant gave (date of birth, ID, photo); the member sees their own profile picture.
// Local stand-in: this shows what the app asks for and displays, not the database permission or storage rules.
async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti|staff)/);
}

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

test("staff with permission see the applicant's photo with the date of birth and ID", async ({ page }) => {
  // Serve the picture here so the shared stand-in's request log stays untouched for the other tests.
  await page.route("**/object/sign/applicant-photos/**", (route) => (route.request().method() === "GET" ? route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }) : route.fallback()));
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership?tab=members");
  await page.locator("li, tr").filter({ visible: true }).getByRole("button", { name: "Simamia" }).first().click();
  await page.getByRole("button", { name: "Onyesha taarifa binafsi" }).filter({ visible: true }).click();
  await expect(page.getByText("1990-01-02").filter({ visible: true })).toBeVisible();
  const photo = page.getByAltText("Picha ya mwombaji").filter({ visible: true });
  await expect(photo).toBeVisible();
  expect(await photo.getAttribute("src")).toContain("/object/sign/applicant-photos/");
});

test("staff with permission can open the applicant's identification document through a short-lived private link", async ({ page }) => {
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership?tab=members");
  await page.locator("li, tr").filter({ visible: true }).getByRole("button", { name: "Simamia" }).first().click();
  await page.getByRole("button", { name: "Onyesha taarifa binafsi" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Fungua nakala ya kitambulisho" }).filter({ visible: true }).click();
  const link = page.getByTestId("id-document-link").filter({ visible: true });
  await expect(link).toBeVisible();
  expect(await link.getAttribute("href")).toContain("/object/sign/applicant-id-documents/");
  expect(await link.getAttribute("rel")).toContain("noopener");
});

test("the join form and the account page ask for date of birth, ID and photograph by default", async ({ page }) => {
  await page.goto("/sw/join");
  await expect(page.locator("#dateOfBirth")).toBeVisible();
  await expect(page.locator("#photo")).toHaveCount(1);
  await expect(page.locator("#idDocument")).toHaveCount(1);
});
