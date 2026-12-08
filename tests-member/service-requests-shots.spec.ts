import { expect, test, type Page } from "@playwright/test";

// Screenshots of Maombi ya Huduma. Runs only when SHOTS is set. DEMO fixtures (port 3404) and local stand-in; not live data.
const dir = process.env.SHOTS;
test.skip(!dir, "set SHOTS=<folder> to capture screenshots");
test.use({ baseURL: "http://localhost:3404" });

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
  for (const who of ["kawaida", "hai", "premium"]) {
    await signIn(page, `tdspdev+${who}@gmail.com`);
    for (const [w, h] of [[360, 760], [375, 812], [390, 844], [412, 915], [768, 1024], [1280, 800], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/sw/member/service-requests");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Maombi ya Huduma");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${who} ${w}px`).toBeLessThanOrEqual(0);
      // Docs rule: at most 20 screenshots per folder. Every width is still checked for overflow above; saved: 4 widths per category, 3 more for Hai.
      if ([360, 390, 768, 1440].includes(w) || (who === "hai" && [375, 412, 1280].includes(w))) await page.screenshot({ path: `${dir}/${who}-${w}.png`, fullPage: true });
    }
    if (who === "hai") {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
      await page.screenshot({ path: `${dir}/hai-form-390.png` });
      await page.keyboard.press("Escape");
      await page.goto("/en/member/service-requests");
      await page.screenshot({ path: `${dir}/hai-en-390.png`, fullPage: true });
      await page.goto("/sw/member/service-requests/demo-8");
      await page.screenshot({ path: `${dir}/hai-detail-390.png`, fullPage: true });
    }
    await page.context().clearCookies();
  }
});
