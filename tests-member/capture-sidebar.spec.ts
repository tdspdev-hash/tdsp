import { test, type Page } from "@playwright/test";

// Evidence capture only: CAPTURE_SIDEBAR=1. Shared sidebar on all ten pages at 1440/1280 (desktop) and 390/360 (drawer open).
test.use({ baseURL: "http://localhost:3404" });
test.skip(process.env.CAPTURE_SIDEBAR !== "1", "evidence capture only");
const PAGES = ["dashboard", "profile", "membership", "service-requests", "markets", "training", "documents", "jobs", "notifications", "settings"];
const WIDTHS = [[1440, 900], [1280, 800], [412, 860], [390, 844], [360, 740]] as const;
const L = process.env.CAPTURE_LANG === "sw" ? "sw" : "en";
test("capture sidebar", async ({ page }: { page: Page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(300_000);
  await page.goto("/sw/login");
  await page.locator("#email").fill("tdspdev+hai@gmail.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/member\/dashboard$/);
  for (const [w, h] of WIDTHS) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/${L}/member/dashboard`, { waitUntil: "networkidle" });
    await page.screenshot({ path: `docs/ui-ux-audit/members-dashboard/shared-sidebar/${L}/switcher-${w}.png`, clip: { x: 0, y: 0, width: w, height: 80 } });
    for (const p of PAGES) {
      await page.goto(`/${L}/member/${p}`, { waitUntil: "networkidle" });
      const burger = page.locator("button[aria-controls=member-sidebar]");
      if (await burger.isVisible()) { await burger.click(); await page.waitForTimeout(600); }
      await page.screenshot({ path: `docs/ui-ux-audit/members-dashboard/shared-sidebar/${L}/${p}-${w}.png` });
    }
  }
});
