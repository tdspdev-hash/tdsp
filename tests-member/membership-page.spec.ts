import { expect, test, type Page } from "@playwright/test";

// My Membership. Local stand-in (tests-member/fake-supabase.mjs), NOT live Supabase: this checks what the app asks for
// and shows, not Row Level Security. Dates and names are synthetic.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const box = async (page: Page, sel: string) => {
  await page.locator(sel).first().waitFor(); // wait for render: under parallel load the box can be null
  return (await page.locator(sel).first().boundingBox())!;
};

test("hero and details show the member's own record; no expiry is invented", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/membership");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uanachama Wangu");
  await expect(page.locator("main")).toContainText("Taarifa za uanachama wako, hadhi, manufaa na nyaraka zinazohusiana.");
  const hero = page.getByRole("region", { name: "Muhtasari wa uanachama wako" });
  for (const t of ["Uanachama Hai", "Uanachama hai", "TDSP/0002/2026", "Aina ya Uanachama", "21 Nov 2026"]) await expect(hero).toContainText(t);
  const info = page.locator("#mp-overview");
  await expect(info).toContainText("Mbagala, Temeke, Dar es Salaam");
  await expect(info.locator("dt", { hasText: "Mwisho wa Uanachama" }).locator("xpath=following-sibling::dd")).toHaveText("—");
  const num = await box(page, "strong:has-text('TDSP/0002/2026')");
  expect(num.height).toBeLessThan(40); // one line
});

test("data isolation and category-specific rendering: each member sees only their own number and benefits", async ({ page }) => {
  const cases = [
    { email: "tdspdev+kawaida@gmail.com", num: "TDSP/0001/2026", cat: "Kawaida", has: ["Mafunzo ya jumla"], not: ["Ushauri wa kitaalamu", "Huduma za Premium"] },
    { email: "tdspdev+hai@gmail.com", num: "TDSP/0002/2026", cat: "Hai", has: ["Mafunzo ya jumla", "Ushauri wa kitaalamu"], not: ["Huduma za Premium"] },
    { email: "tdspdev+premium@gmail.com", num: "TDSP/0003/2026", cat: "Premium", has: ["Huduma za Premium"], not: [] as string[] },
  ];
  for (const c of cases) {
    await signIn(page, c.email);
    await page.goto("/sw/member/membership");
    const main = page.locator("main");
    await expect(main).toContainText(c.num);
    await expect(page.locator("#mp-benefits")).toContainText(`Manufaa ya Uanachama wa ${c.cat}`);
    for (const t of c.has) await expect(page.locator("#mp-benefits")).toContainText(t);
    for (const t of c.not) await expect(page.locator("#mp-benefits")).not.toContainText(t);
    for (const other of cases.filter((o) => o !== c)) await expect(main).not.toContainText(other.num);
    await page.context().clearCookies();
  }
});

test("no approved benefits: an honest empty state, nothing listed as available", async ({ page }) => {
  await signIn(page, "member@example.com");
  await page.goto("/sw/member/membership");
  await expect(page.locator("#mp-benefits")).toContainText("TDSP bado haijaidhinisha manufaa ya aina hii ya uanachama.");
  await expect(page.locator("#mp-benefits li")).toHaveCount(0);
});

test("journey: only stages with a stored record are marked done; unknown ones say so", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/membership");
  const steps = page.locator("ol[class*=journey] > li");
  await expect(steps).toHaveCount(4);
  await expect(steps.nth(0)).toContainText("18 Nov 2026");
  await expect(steps.nth(1)).toContainText("20 Nov 2026"); // reviewed_at (synthetic)
  await expect(steps.nth(2)).toContainText("21 Nov 2026");
  await expect(steps.nth(3)).toContainText("Uanachama hai");
  await page.context().clearCookies();
  await signIn(page, "tdspdev+kawaida@gmail.com"); // no review date recorded
  await page.goto("/sw/member/membership");
  await expect(page.locator("ol[class*=journey] > li").nth(1)).toContainText("Haijathibitishwa");
  await expect(page.locator("ol[class*=journey] > li").nth(1).locator("time")).toHaveCount(0);
});

test("documents, payments and history: honest states, no placeholder downloads or payments", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/membership");
  // The one real document: the member's own approval confirmation, generated from their record.
  await expect(page.locator("#mp-documents a, #mp-documents button")).toHaveText(["Pakua uthibitisho wa uanachama (PDF)"]);
  // Payments: renewal offered with the database fee list (migration 0023); no benefit is promised and nothing is shown as paid.
  await expect(page.locator("#mp-payments")).toContainText("Fanya upya au badilisha kifurushi");
  await expect(page.locator("#mp-payments article")).toHaveCount(3);
  await expect(page.locator("#mp-payments")).not.toContainText("Malipo yamethibitishwa");
  await expect(page.locator("#mp-history li")).toHaveCount(3);
  await expect(page.locator("main")).not.toContainText(/Cheti cha Uanachama|Member Guide|Mwongozo wa Mwanachama/);
});

test("five tabs: each moves to its own section and is marked current", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/membership");
  const tabs = page.getByRole("navigation", { name: "Sehemu za uanachama" });
  await expect(tabs.getByRole("link")).toHaveText(["Muhtasari", "Manufaa", "Malipo", "Nyaraka", "Historia"]);
  await expect(tabs.locator("[aria-current=true]")).toHaveText("Muhtasari");
  for (const [name, id] of [["Manufaa", "mp-benefits"], ["Malipo", "mp-payments"], ["Nyaraka", "mp-documents"], ["Historia", "mp-history"], ["Muhtasari", "mp-overview"]]) {
    await tabs.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(tabs.locator("[aria-current=true]")).toHaveText(name);
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
  await noOverflow(page);
});

test("layout: two columns on desktop, stacked below; hero facts never overflow; bottom bar clears the support strip", async ({ page }, info) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/membership");
  const w = info.project.use.viewport!.width;
  const a = await box(page, "#mp-overview"), b = await box(page, "#mp-benefits");
  if (w >= 900) expect(Math.abs(a.y - b.y)).toBeLessThan(4);
  else expect(b.y).toBeGreaterThan(a.y + a.height - 1);
  await noOverflow(page);
  if (w < 900) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const bar = (await page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" }).boundingBox())!;
    const footer = (await page.getByRole("contentinfo").boundingBox())!;
    expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y + 2);
    await expect(page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" }).locator("[aria-current=page]")).toContainText("Uanachama");
  } else await expect(page.getByRole("navigation", { name: "Menyu ya mwanachama" }).locator("[aria-current=page]")).toHaveText("Uanachama Wangu");
});

test("English page is fully translated", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/membership");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Membership");
  await expect(page.locator("main")).toContainText("Hai Membership");
  await expect(page.getByRole("navigation", { name: "Membership sections" }).getByRole("link")).toHaveText(["Overview", "Benefits", "Payments", "Documents", "History"]);
  expect(await page.locator("main").innerText()).not.toMatch(/Uanachama|Manufaa|Malipo|Nyaraka|Historia|Hatua|Haijathibitishwa|Tarehe/);
  await noOverflow(page);
});
