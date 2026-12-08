import { expect, test } from "@playwright/test";
import { isDesktop } from "./helpers";

// Ajira (jobs): public, logged out, frontend demo data (TDSP_DEMO_JOBS=1 in the test server). Nothing is sent or stored.
const noOverflow = async (page: import("@playwright/test").Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const bottom = (page: import("@playwright/test").Page, lang = "sw") => page.getByRole("navigation", { name: lang === "sw" ? "Menyu ya chini" : "Bottom menu" });

test("listing: loads logged out, no overflow, Ajira active", async ({ page }) => {
  await page.goto("/sw/ajira");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ajira");
  await noOverflow(page);
  if (!isDesktop(page)) await expect(bottom(page).locator("[aria-current=page]")).toHaveText("Ajira");
  else await expect(page.locator("#site-nav a[aria-current=page]")).toHaveText("Ajira");
});

test("listing: three different cards open three different, correct details", async ({ page }) => {
  await page.goto("/sw/ajira");
  const cards = page.locator("a[href^='/sw/ajira/']");
  const hrefs = [...new Set(await cards.evaluateAll((a) => a.map((x) => x.getAttribute("href")!)))].slice(0, 3);
  expect(hrefs.length).toBe(3);
  for (const href of hrefs) {
    await page.goto("/sw/ajira");
    const title = (await page.locator(`a[href='${href}']`).first().innerText()).replace(/Tazama Maelezo/, "").trim();
    await page.locator(`a[href='${href}']`).first().click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    if (title) await expect(page.locator("main")).toContainText(title.split("\n")[0]);
    await expect(page.locator("nav[aria-label] [aria-current=page], #site-nav [aria-current=page]").last()).toContainText("Ajira");
  }
});

test("listing: search and category filter change the results", async ({ page }) => {
  await page.goto("/sw/ajira");
  const count = () => page.locator("a[href^='/sw/ajira/']").evaluateAll((a) => new Set(a.map((x) => x.getAttribute("href"))).size);
  const before = await count();
  await page.getByRole("searchbox").first().fill("samaki");
  await page.getByRole("searchbox").first().press("Enter");
  await expect.poll(count).toBeLessThan(before);
  expect(await count()).toBeGreaterThan(0);
  await page.getByRole("searchbox").first().fill("zzzz-hakuna");
  await page.getByRole("searchbox").first().press("Enter");
  await expect.poll(count).toBe(0);
});

test("detail: unknown slug is the 404 page; English route works", async ({ page }) => {
  const r = await page.goto("/sw/ajira/haipo-kabisa");
  expect(r?.status()).toBe(404);
  const r2 = await page.goto("/en/jobs/afisa-ugani-kilimo");
  expect(r2?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Job Details");
  const r3 = await page.goto("/sw/ajira/afisa-ugani-kilimo");
  expect(r3?.status()).toBe(200);
  await noOverflow(page);
});

test("detail: apply is a demo that validates and never claims a submission", async ({ page }) => {
  await page.goto("/sw/ajira/afisa-ugani-kilimo");
  await page.getByRole("button", { name: /Omba Sasa/ }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toContainText("Afisa Ugani wa Kilimo");
  await dlg.getByRole("button", { name: /Tuma Ombi/ }).click();
  await expect(dlg.getByRole("alert")).toHaveCount(3);
  await dlg.locator("[name=name]").fill("Asha Mfano");
  await dlg.locator("[name=phone]").fill("0712345678");
  await dlg.locator("[name=email]").fill("asha@example.com");
  await dlg.getByRole("button", { name: /Tuma Ombi/ }).click();
  await expect(dlg.getByRole("status")).toContainText("Halijatumwa kwa mwajiri");
});

test("detail: bookmark persists across navigation in the session; share falls back to copy", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.goto("/sw/ajira/afisa-ugani-kilimo");
  const bm = page.getByRole("button", { name: /Hifadhi|Imehifadhiwa/ }).first();
  await expect(bm).toHaveAttribute("aria-pressed", "false");
  await bm.click();
  await expect(bm).toHaveAttribute("aria-pressed", "true");
  await page.goto("/sw/ajira/afisa-ugani-kilimo");
  await expect(page.getByRole("button", { name: /Hifadhi|Imehifadhiwa/ }).first()).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
  await page.getByRole("button", { name: "Shiriki" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Kiungo kimenakiliwa" })).toBeVisible();
});

test("employer profile: opens from the detail page, lists its own vacancies, 404 when unknown", async ({ page }) => {
  await page.goto("/sw/ajira/afisa-ugani-kilimo");
  await page.getByRole("link", { name: /Tazama Profile ya Mwajiri/ }).click();
  await expect(page).toHaveURL(/\/sw\/waajiri\/agri-dev$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wasifu wa Mwajiri");
  const jobs = page.locator("a[href^='/sw/ajira/']");
  expect(await jobs.count()).toBeGreaterThanOrEqual(2);
  await jobs.first().click();
  await expect(page).toHaveURL(/\/sw\/ajira\//);
  expect((await page.goto("/sw/waajiri/haipo"))?.status()).toBe(404);
  expect((await page.goto("/en/employers/agri-dev"))?.status()).toBe(200);
  await page.goto("/sw/waajiri/agri-dev");
  await noOverflow(page);
  if (!isDesktop(page)) await expect(bottom(page).locator("[aria-current=page]")).toHaveText("Ajira");
});

test("Zaidi opens the menu in place, with dropdowns to every section", async ({ page }) => {
  test.skip(isDesktop(page), "mobile bottom bar only");
  await page.goto("/sw/ajira");
  const more = bottom(page).getByRole("button", { name: "Zaidi" });
  await more.click();
  await expect(page).toHaveURL(/\/sw\/ajira$/);
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  for (const group of await menu.locator("summary").all()) await group.click();
  const hrefs = await menu.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  for (const path of ["", "/about", "/uanachama", "/farmers-value-chain", "/miradi-na-andiko", "/financial-linkage", "/masoko", "/elimu-na-ujuzi", "/watoa-huduma", "/kituo-cha-nyaraka", "/mawasiliano", "/habari-na-fursa", "/akaunti", "/login", "/join", "/forgot-password", "/ajira"]) {
    expect(hrefs, path).toContain(`/sw${path}`);
  }
  await noOverflow(page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await more.click();
  await menu.getByRole("link", { name: "Masoko" }).click(); // the dropdowns opened above stay open
  await expect(page).toHaveURL(/\/sw\/masoko$/);
  await expect(menu).toBeHidden();
  await page.goto("/sw/ukurasa-usiokuwepo");
  await expect(bottom(page).getByRole("link")).toHaveCount(5);
  await expect(bottom(page).getByRole("button", { name: "Zaidi" })).toBeVisible();
});

test("desktop menu: mega menu opens by click, closes with Escape and outside click", async ({ page }) => {
  test.skip(!isDesktop(page), "desktop only");
  await page.goto("/sw");
  const btn = page.getByRole("button", { name: /Huduma Zetu/ });
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#site-nav").getByRole("link", { name: /Watoa Huduma/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  await btn.click();
  await page.mouse.click(5, 600);
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  await noOverflow(page);
});
