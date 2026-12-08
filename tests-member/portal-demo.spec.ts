import { expect, test, type Page } from "@playwright/test";

// Frontend demo data (TDSP_DEMO_PORTAL=1) on the SEPARATE demo server (port 3404, same build). Nothing is sent to Supabase;
// the category comes from the server-verified record, so each test account sees its own figures.
test.use({ baseURL: "http://localhost:3404" });
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

// The dashboard shows no usage figure: usage is not tracked anywhere, so no percentage or "x / y" count is invented (redesign brief, 3 Dec 2026).
for (const email of ["tdspdev+kawaida@gmail.com", "tdspdev+hai@gmail.com", "tdspdev+premium@gmail.com"]) {
  test(`dashboard shows no invented usage figure for ${email.split("+")[1].split("@")[0]}`, async ({ page }) => {
    await signIn(page, email);
    await expect(page.getByRole("img", { name: /Matumizi ya Huduma/ })).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(/\d+%/);
    await expect(page.locator("main")).toContainText("Huduma Zangu");
    await noOverflow(page);
  });
}

test("membership documents are populated in demo mode, in both languages, and the button never claims a download", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/membership");
  const docs = page.locator("#mp-documents");
  await expect(docs).toContainText("Cheti cha Uanachama");
  await expect(docs).toContainText("Mwongozo wa Mwanachama");
  await docs.getByRole("button", { name: /Pakua Cheti/ }).click();
  await expect(docs.getByRole("status")).toContainText("maonyesho");
  await expect(docs.locator("a")).toHaveCount(0);
  await noOverflow(page);
  await page.goto("/en/member/membership");
  await expect(page.locator("#mp-documents")).toContainText("Membership Certificate");
  await expect(page.locator("#mp-documents")).not.toContainText("Cheti");
});
