import { test, type Page } from "@playwright/test";

// Evidence capture only (no assertions): runs only with CAPTURE_MEMBERS=1. Demo server (port 3404), synthetic members.
test.use({ baseURL: "http://localhost:3404" });
test.skip(process.env.CAPTURE_MEMBERS !== "1", "evidence capture only");
const PAGES = ["dashboard", "profile", "membership", "service-requests", "markets", "training", "documents", "jobs", "notifications", "settings"];
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/member\/dashboard$/);
}
for (const cat of ["hai", "kawaida", "premium"]) {
  test(`capture ${cat}`, async ({ page }, info) => {
    await signIn(page, `tdspdev+${cat}@gmail.com`);
    for (const p of PAGES) {
      await page.goto(`/sw/member/${p}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `docs/ui-ux-audit/members-dashboard/${p}/${cat}-${info.project.name}.png`, fullPage: true });
    }
  });
}
