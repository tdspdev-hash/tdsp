import { expect, test, type Page } from "@playwright/test";

// Screenshot QA for My Profile and the bottom navigation. Runs only when SHOTS is set (a folder path).
// Local stand-in data (tests-member/fake-supabase.mjs), not live Supabase.
const dir = process.env.SHOTS;
test.skip(!dir, "set SHOTS=<folder> to capture screenshots");

async function signIn(page: Page) {
  await page.goto("/sw/login");
  await page.locator("#email").fill("tdspdev+hai@gmail.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("capture", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project drives every viewport");
  await signIn(page);
  for (const [w, h] of [[320, 700], [375, 812], [390, 844], [430, 932], [768, 1024], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/sw/member/profile");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wasifu Wangu");
    expect(await overflow(page), `${w}px`).toBeLessThanOrEqual(0);
    if (w < 900) {
      await page.screenshot({ path: `${dir}/profile-${w}-top.png` });
      await page.screenshot({ path: `${dir}/profile-${w}-full.png`, fullPage: true });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.screenshot({ path: `${dir}/profile-${w}-bottom.png` });
    } else await page.screenshot({ path: `${dir}/profile-${w}.png`, fullPage: true });
  }
  // Zaidi sheet, on a phone
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sw/member/profile");
  await page.screenshot({ path: `${dir}/zaidi-closed-390.png` });
  await page.getByRole("button", { name: /Zaidi/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/zaidi-open-390.png` });
  await page.getByRole("dialog").getByRole("link", { name: "Masoko" }).click();
  await expect(page).toHaveURL(/markets$/);
  await page.screenshot({ path: `${dir}/zaidi-destination-active-390.png` });
  await page.getByRole("button", { name: /Zaidi/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/zaidi-open-active-item-390.png` });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/sw/member/profile");
  await page.getByRole("button", { name: /Zaidi/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/zaidi-open-320.png` });
  // desktop sidebar active state
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sw/member/profile");
  await page.screenshot({ path: `${dir}/desktop-sidebar-active-1440.png`, clip: { x: 0, y: 0, width: 300, height: 700 } });
});
