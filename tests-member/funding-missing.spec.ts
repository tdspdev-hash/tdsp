import { expect, test } from "@playwright/test";

// A database WITHOUT migration 0027 (production until it is separately authorised): the public project pages must
// stay normal, with no funding section and no error. The fake has one global switch, so this file runs ALONE:
//   FUND_MISSING_RUN=1 npx playwright test -c playwright.member.config.ts tests-member/funding-missing.spec.ts --workers=1
test.skip(!process.env.FUND_MISSING_RUN, "uses a global switch on the fake server; run alone (see the comment above)");
test.describe.configure({ mode: "serial" });
const fake = "http://127.0.0.1:54999";

test.beforeAll(async () => { await fetch(`${fake}/fund-missing?on=1`); });
test.afterAll(async () => { await fetch(`${fake}/fund-missing?on=0`); });

test("without 0027 the project list and detail pages still load and show no funding", async ({ page }) => {
  for (const path of ["/en/projects-and-proposals", "/sw/miradi-na-andiko", "/en/projects-and-proposals/zz-funded-project"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.getByTestId("funding-card")).toHaveCount(0);
    await expect(page.getByTestId("funding-detail")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Give Us Funds|Changia Mradi/ })).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
