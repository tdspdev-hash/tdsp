import { expect, test, type Page } from "@playwright/test";

// Screenshots of My Membership. Runs only when SHOTS is set. Local stand-in data, not live Supabase.
const dir = process.env.SHOTS;
test.skip(!dir, "set SHOTS=<folder> to capture screenshots");

async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}

test("capture", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project drives every viewport");
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const [w, h] of [[320, 700], [360, 760], [375, 812], [390, 844], [430, 932], [768, 1024], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/sw/member/membership");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uanachama Wangu");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${w}px`).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${dir}/membership-${w}.png`, fullPage: true });
    if (w < 900) {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.screenshot({ path: `${dir}/membership-${w}-bottom.png` });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/member/membership");
  await page.screenshot({ path: `${dir}/membership-en-390.png`, fullPage: true });
  await page.context().clearCookies();
  await signIn(page, "member@example.com"); // no approved benefits: the empty state
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sw/member/membership");
  await page.screenshot({ path: `${dir}/membership-no-benefits-1440.png`, fullPage: true });
});
