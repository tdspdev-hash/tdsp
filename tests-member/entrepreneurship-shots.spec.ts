import { expect, test, type Page } from "@playwright/test";

// Screenshots of Ujasiriamali. Runs only when SHOTS is set. LOCAL stand-in with synthetic data (Hai has three businesses in three states); not live data.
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
  const E = "/sw/member/entrepreneurship";
  await signIn(page, "tdspdev+hai@gmail.com");
  const shot = async (name: string, w: number, h: number, path: string, opts: { full?: boolean } = {}) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), name).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${dir}/${name}.png`, fullPage: opts.full ?? true });
  };
  for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) {
    await shot(`overview-${w}`, w, h, E);
    await shot(`businesses-${w}`, w, h, `${E}/businesses`);
  }
  await shot("register-390", 390, 844, `${E}/register`);
  await shot("register-1440", 1440, 900, `${E}/register`);
  await shot("services-1440", 1440, 900, `${E}/services`);
  await shot("markets-1440", 1440, 900, `${E}/markets`);
  await shot("training-1440", 1440, 900, `${E}/training`);
  await shot("applications-1440", 1440, 900, `${E}/applications`);
  await shot("overview-english-1440", 1440, 900, "/en/member/entrepreneurship");
  // detail of the business that needs changes (feedback from TDSP)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${E}/businesses`);
  await page.locator("[data-testid=biz-cards] > li").filter({ hasText: "Duka la Hai" }).getByRole("link", { name: /Tazama/ }).click();
  await expect(page.getByText("Ongeza anwani kamili ya duka.")).toBeVisible();
  await page.screenshot({ path: `${dir}/detail-feedback-1440.png`, fullPage: true });
  // validation state
  await page.goto(`${E}/register`);
  await page.getByRole("button", { name: "Hifadhi na uwasilishe" }).click();
  await expect(page.getByText("Andika jina la biashara").first()).toBeVisible();
  await page.screenshot({ path: `${dir}/register-validation-1440.png`, fullPage: true });
});
