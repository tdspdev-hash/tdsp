import { expect, test, type Page, type TestInfo } from "@playwright/test";

// The account page's route from a new account to a member, against the LOCAL stand-in (no RLS).
async function signIn(page: Page, email: string, lang: "en" | "sw") {
  await page.context().clearCookies();
  await page.goto(`/${lang}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: lang === "en" ? /Sign In to Your Account/ : /Ingia/ }).click();
  await page.waitForURL(/\/(akaunti|account)$/);
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const current = (page: Page) => page.locator('li[aria-current="step"] strong');

const CASES: { email: string; step: { en: RegExp; sw: RegExp } }[] = [
  { email: "newapp@example.com", step: { en: /Send your membership application/, sw: /Tuma ombi la uanachama/ } },
  { email: "pending@example.com", step: { en: /Pay the joining fee and upload the receipt/, sw: /Lipa ada ya kujiunga na pakia risiti/ } },
];

for (const lang of ["en", "sw"] as const) {
  for (const c of CASES) {
    test(`steps ${lang} ${c.email}`, async ({ page }, info: TestInfo) => {
      await signIn(page, c.email, lang);
      await expect(page.getByRole("heading", { name: lang === "en" ? "Your membership steps" : "Hatua za uanachama wako" })).toBeVisible();
      await expect(current(page)).toHaveText(c.step[lang]);
      await expect(page.locator("li[aria-current='step']")).toHaveCount(1);
      expect(await noOverflow(page)).toBe(true);
      if (lang === "en") await page.screenshot({ path: `docs/SCREENSHOTS/MEMBERSHIP-STEPS/${c.email.split("@")[0]}-${info.project.name}.png`, fullPage: true });
    });
  }
}
