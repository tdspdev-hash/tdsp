import { expect, test, type Page } from "@playwright/test";

// Screenshots of Mipangilio (port 3403, local stand-in). Runs only when SHOTS is set.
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
  test.setTimeout(180_000);
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const [w, h] of [[360, 760], [375, 812], [390, 844], [412, 915], [768, 1024], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/sw/member/settings");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mipangilio");
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${w}px`).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${dir}/hai-${w}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sw/member/settings");
  await page.getByRole("button", { name: /Usalama wa Akaunti/ }).click();
  await page.screenshot({ path: `${dir}/hai-security-390.png`, fullPage: true });
  await page.goto("/en/member/settings");
  await page.screenshot({ path: `${dir}/hai-en-390.png`, fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/member/settings");
  await page.screenshot({ path: `${dir}/hai-en-1440.png`, fullPage: true });
});
