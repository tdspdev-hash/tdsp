import { expect, test, type Page } from "@playwright/test";

// Demo fixtures: a SEPARATE server (port 3404, same build) with TDSP_DEMO_SERVICE_REQUESTS=1. The fixtures live in
// lib/service-requests/demo.ts and are never sent to Supabase. The set is chosen from the server-verified category.
test.use({ baseURL: "http://localhost:3404" });
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const stat = (page: Page, k: string) => page.locator(`[data-testid=stat-${k}] strong`);
const CASES = [
  { email: "tdspdev+kawaida@gmail.com", total: "3", completed: "1", ongoing: "1", rejected: "1", types: ["Uanachama", "Mafunzo"], not: ["Financial Linkage (Uunganishaji wa Fedha)", "Masoko", "Mradi / Pendekezo"] },
  { email: "tdspdev+hai@gmail.com", total: "8", completed: "3", ongoing: "4", rejected: "1", types: ["Uanachama", "Mafunzo", "Mradi / Pendekezo", "Nyingine"], not: ["Financial Linkage (Uunganishaji wa Fedha)", "Masoko"] },
  { email: "tdspdev+premium@gmail.com", total: "9", completed: "4", ongoing: "4", rejected: "1", types: ["Financial Linkage (Uunganishaji wa Fedha)", "Masoko", "Mafunzo", "Nyingine"], not: [] as string[] },
];

for (const c of CASES) {
  test(`demo ${c.email}: banner, statistics and category-specific services`, async ({ page }) => {
    await signIn(page, c.email);
    await page.goto("/sw/member/service-requests");
    await expect(page.getByTestId("demo-banner")).toHaveCount(0);
    for (const [k, v] of Object.entries({ total: c.total, completed: c.completed, ongoing: c.ongoing, rejected: c.rejected })) await expect(stat(page, k)).toHaveText(v);
    await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
    const opts = await page.getByRole("dialog").locator("select option").allTextContents();
    for (const o of c.types) expect(opts).toContain(o);
    for (const o of c.not) expect(opts).not.toContain(o);
  });
}

test("demo submission creates nothing and says so; demo detail labels its history as demonstration", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/service-requests");
  await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Aina ya Huduma").selectOption("training");
  await d.getByLabel("Mada ya Ombi").fill("Jaribio la maonyesho");
  await d.getByRole("button", { name: "Tuma Ombi" }).click();
  await expect(d).toContainText("Hii ni hali ya maonyesho: ombi halikutumwa kwa TDSP.");
  await page.goto("/sw/member/service-requests/demo-8");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SRV/0008/2026");
  await expect(page.locator("main")).toContainText("Historia ya maonyesho (si ya kweli)");
  // A demo id from another category's set does not exist for this member.
  await page.goto("/sw/member/service-requests/demo-9");
  await expect(page.locator("body")).toContainText("404");
});
