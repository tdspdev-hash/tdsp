import { expect, test, type Page } from "@playwright/test";
import { countStats, filterTraining, formatRange, type Training } from "../lib/training/config";

// Mafunzo. Pure rules, the live server on 3403 (no training backend), and the DEMO server on 3404 (TDSP_DEMO_TRAINING=1).
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const mk = (id: string, status: Training["status"], group: Training["group"], region: string, title: string): Training => ({ id, title, description: "d", startsOn: "2026-11-20", endsOn: "2026-12-05", area: "a", region, group, status, image: null });
const ROWS = [mk("1", "ongoing", "farmers", "Pwani", "Udongo"), mk("2", "upcoming", "youth", "Arusha", "Vijana"), mk("3", "completed", "farmers", "Pwani", "Asali")];
const F = { status: "all", region: "all", group: "all", query: "" } as const;

test.describe("pure rules", () => {
  test("statistics, filters and date ranges", () => {
    expect(countStats(ROWS)).toEqual({ total: 3, ongoing: 1, upcoming: 1, completed: 1 });
    expect(filterTraining(ROWS, { ...F, status: "upcoming" }).map((t) => t.id)).toEqual(["2"]);
    expect(filterTraining(ROWS, { ...F, region: "Pwani", group: "farmers" }).map((t) => t.id)).toEqual(["1", "3"]);
    expect(filterTraining(ROWS, { ...F, query: "asa" }).map((t) => t.id)).toEqual(["3"]);
    expect(formatRange("sw", "2026-11-20", "2026-12-05")).toBe("20 Nov – 05 Des 2026");
    expect(formatRange("en", "2026-11-20", "2026-12-05")).toBe("20 Nov – 05 Dec 2026");
    expect(formatRange("sw", "2026-11-20", "2026-11-20")).toBe("20 Nov 2026");
  });
});

test("live: approved training entitlement but no backend = honest not-switched-on state; no demo content", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/training");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mafunzo");
  await expect(page.getByTestId("unavailable")).toContainText("Mafunzo bado hayajawashwa");
  await expect(page.locator("[data-testid=demo-banner]")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Kilimo Hai na Usimamizi wa Udongo");
  await page.goto("/sw/member/training/demo-01");
  await expect(page.locator("body")).toContainText("404");
});

test("live: a member with no approved training entitlement sees the restricted state", async ({ page }) => {
  await signIn(page, "member@example.com");
  await page.goto("/sw/member/training");
  await expect(page.getByTestId("restricted")).toContainText("Huduma hizi bado hazijaidhinishwa kwa kundi lako la uanachama.");
});

test.describe("demo mode", () => {
  test.use({ baseURL: "http://localhost:3404" });
  const rows = (page: Page) => page.locator("[data-testid=trainings] > li");

  for (const who of ["kawaida", "hai", "premium"]) {
    test(`${who}: labelled demo, hero, statistics computed from the records, no invented attendance`, async ({ page }) => {
      await signIn(page, `tdspdev+${who}@gmail.com`);
      await page.goto("/sw/member/training");
      await expect(page.getByTestId("demo-banner")).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 2, name: /Jenga Ujuzi/ })).toBeVisible();
      for (const [k, v] of Object.entries({ total: "12", ongoing: "3", completed: "5", attended: "—" })) await expect(page.locator(`[data-testid=stat-${k}] strong`)).toHaveText(v);
      await expect(page.getByRole("button", { name: /^Yote \(12\)/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /^Ijayo \(4\)/ })).toBeVisible();
      await expect(rows(page).first()).toContainText("Kilimo Hai na Usimamizi wa Udongo");
      await expect(rows(page).first()).toContainText("20 Nov – 05 Des 2026");
      await noOverflow(page);
    });
  }

  test("status, location, target group and search work together; pagination resets; details open; registration never fakes success", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/training");
    await expect(page.getByTestId("summary")).toContainText("kati ya 12 mafunzo");
    await page.getByRole("button", { name: "Ukurasa unaofuata" }).click();
    await expect(page.getByRole("button", { name: "Ukurasa 2" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: /^Imekamilika \(5\)/ }).click();
    await expect(page.getByTestId("summary")).toContainText("kati ya 5 mafunzo");
    await page.locator("#tr-region").selectOption("Dodoma");
    await expect(page.getByTestId("summary")).toContainText("kati ya 1 mafunzo");
    await page.getByRole("searchbox").fill("zzzz");
    await expect(page.getByText("Hakuna mafunzo yanayolingana")).toBeVisible();
    await page.getByRole("button", { name: "Ondoa vichujio" }).click();
    await page.locator("#tr-group").selectOption("livestock");
    await expect(page.getByTestId("summary")).toContainText("kati ya 2 mafunzo");
    await page.locator("#tr-status").selectOption("upcoming");
    await expect(rows(page)).toHaveCount(1);
    await page.getByRole("link", { name: /^Jisajili/ }).click();
    await expect(page).toHaveURL(/training\/demo-02#tr-registration/);
    await expect(page.locator("#tr-registration")).toContainText("Usajili wa mtandaoni bado haujawashwa");
    await expect(page.locator("main")).not.toContainText(/umefanikiwa|umesajiliwa|successfully/i);
    await expect(page.getByTestId("demo-banner")).toHaveCount(0);
  });

  test("English", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/en/member/training");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Training");
    for (const t of ["Total Training", "In Progress", "Target Group", "Build Skills,", "View Available Training"]) await expect(page.locator("main")).toContainText(t);
    await expect(rows(page).first()).toContainText("Organic Farming and Soil Management");
    await expect(rows(page).first()).toContainText("20 Nov – 05 Dec 2026");
    await expect(page.locator("main")).not.toContainText("Mafunzo");
  });

  test("layout: grid on desktop, image-left cards below; chips on one row; no overflow", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/training");
    await noOverflow(page);
    const tops = await page.locator('ul[aria-label="Chuja kwa hali ya mafunzo"] li').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(tops).toBe(1);
    await expect(rows(page).nth(1)).toBeVisible();
    const w = page.viewportSize()?.width ?? 0;
    const a = (await rows(page).nth(0).boundingBox())!, b = (await rows(page).nth(1).boundingBox())!;
    if (w >= 900) expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    else expect(b.y).toBeGreaterThan(a.y + a.height - 1);
  });
});
