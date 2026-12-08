import { expect, test, type Page } from "@playwright/test";

// The five required Maombi ya Huduma screenshots. Runs only when SHOTS is set. DEMO fixtures (port 3404) and local stand-in; not live data.
const dir = process.env.SHOTS;
test.skip(!dir, "set SHOTS=<folder> to capture screenshots");
test.use({ baseURL: "http://localhost:3404" });

async function signIn(page: Page) {
  await page.goto("/sw/login");
  await page.locator("#email").fill("tdspdev+hai@gmail.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}

test("capture required screenshots", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project drives every viewport");
  test.setTimeout(120_000);
  await signIn(page);
  const shots: [string, number, number, string][] = [
    ["service-requests-desktop-1280.png", 1280, 800, "/sw/member/service-requests"],
    ["service-requests-desktop-1440.png", 1440, 900, "/sw/member/service-requests"],
    ["service-requests-tablet-768.png", 768, 1024, "/sw/member/service-requests"],
    ["service-requests-mobile-390.png", 390, 844, "/sw/member/service-requests"],
    ["service-requests-desktop-english-1440.png", 1440, 900, "/en/member/service-requests"],
  ];
  for (const [file, w, h, path] of shots) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), file).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${dir}/${file}`, fullPage: true });
  }
  // Form state at desktop width.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sw/member/service-requests");
  await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
  await page.screenshot({ path: `${dir}/service-requests-form-desktop-1440.png` });
});
