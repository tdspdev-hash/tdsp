import { expect, test, type Page } from "@playwright/test";
import { countStats, filterListings, formatPrice, type Listing } from "../lib/markets/config";

// Masoko. Pure rules, the live server on 3403, and the DEMO server on 3404 (TDSP_DEMO_MARKETS=1).
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const mk = (id: string, category: Listing["category"], title: string, price: number | null, status: Listing["status"], day: number, region = "Pwani"): Listing => ({ id, category, title, description: "d", area: "a", region, price, unit: null, plus: false, status, createdAt: `2026-12-0${day}T00:00:00Z`, image: null });
const ROWS = [mk("1", "kilimo", "Nyanya", 2000, "active", 1), mk("2", "ufundi", "Vikapu", 15000, "review", 2, "Arusha"), mk("3", "kilimo", "Asali", null, "expired", 3)];
const F = { category: "all", region: "all", query: "", sort: "newest", categoryLabel: (c: string) => c } as const;

test.describe("pure rules", () => {
  test("statistics, filters, sorting and price wording", () => {
    expect(countStats(ROWS)).toEqual({ total: 3, active: 1, review: 1, expired: 1 });
    expect(filterListings(ROWS, { ...F, category: "kilimo" }).map((l) => l.id)).toEqual(["3", "1"]);
    expect(filterListings(ROWS, { ...F, region: "Arusha" }).map((l) => l.id)).toEqual(["2"]);
    expect(filterListings(ROWS, { ...F, query: "vika" }).map((l) => l.id)).toEqual(["2"]);
    expect(filterListings(ROWS, { ...F, sort: "priceAsc" }).map((l) => l.id)).toEqual(["1", "2", "3"]);
    expect(filterListings(ROWS, { ...F, sort: "priceDesc" }).map((l) => l.id)).toEqual(["2", "1", "3"]);
    expect(filterListings(ROWS, { ...F, sort: "title" }).map((l) => l.id)).toEqual(["3", "1", "2"]);
    expect(formatPrice({ price: 2000, unit: "Kg", plus: false }, "x")).toBe("TSh 2,000 / Kg");
    expect(formatPrice({ price: 10000, unit: null, plus: true }, "x")).toBe("TSh 10,000+");
    expect(formatPrice({ price: null, unit: null, plus: false }, "Bei kwa maelewano")).toBe("Bei kwa maelewano");
  });
});

test("live: approved listings and their detail come from the database; no demo content or invented price", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/markets");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Masoko");
  await expect(page.getByTestId("listings")).toContainText("Zao la Majaribio");
  await expect(page.locator("[data-testid=demo-banner]")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Nyanya Bora");
  await expect(page.locator("main")).not.toContainText("TSh");
  await noOverflow(page);
  await page.getByRole("link", { name: /Tazama Zao la Majaribio/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zao la Majaribio");
  await expect(page.locator("main")).toContainText("Magunia 3");
  await page.goto("/sw/member/markets/demo-01");
  await expect(page.locator("body")).toContainText("404");
});

test("live: a member sends a listing for review, it persists, and can be withdrawn", async ({ page }, info) => {
  const produce = `Jaribio ${info.project.name}`;
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto("/sw/member/markets");
  await page.getByRole("button", { name: "Tangaza Mazao" }).click();
  const form = page.getByRole("form", { name: "Tangaza Mazao" });
  await form.getByRole("button", { name: "Tuma kwa ukaguzi" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Andika zao" })).toBeVisible();
  await form.getByLabel("Zao au bidhaa").fill(produce);
  await noOverflow(page);
  await form.getByRole("button", { name: "Tuma kwa ukaguzi" }).click();
  await expect(page.getByText("Tangazo limetumwa")).toBeVisible();
  await page.reload();
  const row = page.getByTestId("my-listings").locator("li").filter({ hasText: produce });
  await expect(row).toContainText("Linasubiri ukaguzi");
  await expect(page.getByTestId("listings")).not.toContainText(produce);
  await row.getByRole("button", { name: /Ondoa tangazo/ }).click();
  await expect(row).toContainText("Limeondolewa");
});

test("live: a member registers a buying need, it persists, and can be withdrawn", async ({ page }, info) => {
  const product = `Hitaji ${info.project.name}`;
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto("/sw/member/markets");
  await page.getByRole("button", { name: "Sajili Mahitaji" }).click();
  const form = page.getByRole("form", { name: "Sajili Mahitaji" });
  await form.getByRole("button", { name: "Tuma mahitaji" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Andika bidhaa unayotaka" })).toBeVisible();
  await form.getByLabel("Bidhaa unayotaka").fill(product);
  await noOverflow(page);
  await form.getByRole("button", { name: "Tuma mahitaji" }).click();
  await expect(page.getByText("Mahitaji yako yametumwa kwa TDSP.")).toBeVisible();
  await page.reload();
  const row = page.getByTestId("my-needs").locator("li").filter({ hasText: product });
  await expect(row).toContainText("Linasubiri kuunganishwa");
  await row.getByRole("button", { name: /Ondoa hitaji/ }).click();
  await expect(row).toContainText("Limeondolewa");
});

test.describe("demo mode", () => {
  test.use({ baseURL: "http://localhost:3404" });
  const rows = (page: Page) => page.locator("[data-testid=listings] > li");

  for (const who of ["kawaida", "hai", "premium"]) {
    test(`${who}: the same demo marketplace, labelled, with statistics from the listings`, async ({ page }) => {
      await signIn(page, `tdspdev+${who}@gmail.com`);
      await page.goto("/sw/member/markets");
      await expect(page.getByTestId("demo-banner")).toHaveCount(0);
      for (const [k, v] of Object.entries({ total: "24", completed: "18", ongoing: "4", rejected: "2" })) await expect(page.locator(`[data-testid=stat-${k}] strong`)).toHaveText(v);
      await expect(page.getByRole("button", { name: /^Yote \(24\)/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /^Kilimo \(8\)/ })).toBeVisible();
      await expect(rows(page).first()).toContainText("Nyanya Bora (Kg)");
      await expect(rows(page).first()).toContainText("TSh 2,000 / Kg");
      await noOverflow(page);
    });
  }

  test("category, location, search, sort and pagination work together; details open; contact goes to the public contact page", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/markets");
        await expect(page.getByTestId("summary")).toContainText(`1 – `);
    await expect(page.getByTestId("summary")).toContainText("kati ya 24 matangazo");
    await page.getByRole("button", { name: "Ukurasa unaofuata" }).click();
    await expect(page.getByRole("button", { name: "Ukurasa 2" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: /^Ufundi \(5\)/ }).click(); // filtering resets to page 1
    await expect(page.getByTestId("summary")).toContainText("kati ya 5 matangazo");
    await expect(rows(page).first()).toBeVisible();
    await page.locator("#mk-region").selectOption("Dar es Salaam");
    await expect(page.getByTestId("summary")).toContainText("kati ya 2 matangazo");
    await page.getByRole("searchbox").fill("vikapu");
    await expect(rows(page)).toHaveCount(1);
    await page.getByRole("searchbox").fill("zzzz");
    await expect(page.getByText("Hakuna matangazo yanayolingana")).toBeVisible();
    await page.getByRole("button", { name: "Ondoa vichujio" }).click();
    await page.locator("#mk-sort").selectOption("priceDesc");
    await expect(rows(page).first()).toContainText("Mafunzo ya Ufugaji");
    await page.locator("#mk-sort").selectOption("newest");
    await rows(page).first().getByRole("link", { name: /Tazama/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nyanya Bora (Kg)");
    await expect(page.getByTestId("demo-banner")).toHaveCount(0);
    await page.goBack();
    await expect(rows(page).first().getByRole("link", { name: /Wasiliana/ })).toHaveAttribute("href", /mawasiliano/);
  });

  test("advertising has no workflow: the button says so instead of pretending", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/markets");
    await page.getByRole("button", { name: "Tangaza Bidhaa au Huduma" }).click();
    await expect(page.getByRole("status").filter({ hasText: "bado haijawashwa" })).toBeVisible();
  });

  test("English", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/en/member/markets");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Markets");
    for (const t of ["Total Listings", "Advertise a Product or Service", "Agriculture (8)", "Sort by"]) await expect(page.locator("main")).toContainText(t);
    await expect(rows(page).first()).toContainText("Quality Tomatoes (Kg)");
    await expect(page.locator("main")).not.toContainText("Matangazo");
  });

  test("layout: grid on desktop, image-left cards below; nothing overflows; chips scroll in one row", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/markets");
    await noOverflow(page);
    const chips = page.locator('ul[aria-label="Chuja kwa kategoria"]');
    const tops = await chips.locator("li").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(tops).toBe(1);
    const w = page.viewportSize()?.width ?? 0;
    await expect(rows(page).nth(1)).toBeVisible();
    const a = (await rows(page).nth(0).boundingBox())!, b = (await rows(page).nth(1).boundingBox())!;
    if (w >= 900) expect(Math.abs(a.y - b.y)).toBeLessThan(2); // side by side
    else expect(b.y).toBeGreaterThan(a.y + a.height - 1); // stacked
  });
});
