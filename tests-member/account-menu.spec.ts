import { expect, test, type Page } from "@playwright/test";

// Header account menu (shared member layout). Local stand-in, not live Supabase.
async function signIn(page: Page, email: string, lang = "en") {
  await page.goto(`/${lang}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /sign in|log in|ingia/i }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const trigger = (page: Page, lang = "en") => page.getByRole("button", { name: lang === "en" ? "Account menu" : "Menyu ya akaunti" });
const PAGES = ["dashboard", "profile", "membership", "service-requests", "markets", "training", "documents", "jobs", "notifications", "settings"];

test("identity, My Profile, Settings, Back to website and Sign out; stays inside the viewport", async ({ page }) => {
  await signIn(page, "tdspdev+kawaida@gmail.com");
  const t = trigger(page);
  await expect(t).toHaveAttribute("aria-expanded", "false");
  await t.click();
  await expect(t).toHaveAttribute("aria-expanded", "true");
  const panel = page.getByRole("group", { name: "Account menu" });
  await expect(panel).toContainText("Test Kawaida");
  await expect(panel).toContainText("Member · Kawaida");
  await expect(panel).toContainText("Active account");
  const links = panel.getByRole("navigation").getByRole("link");
  await expect(links).toHaveText(["My Profile", "Settings", "Back to website"]);
  await expect(panel.getByRole("button", { name: "Sign out" })).toBeVisible();
  const b = (await panel.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(vp.width);
  expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
  await noOverflow(page);
});

test("Escape and an outside click close it; Escape returns focus to the button; choosing a link closes it", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  const t = trigger(page);
  await t.click();
  await page.keyboard.press("Escape");
  await expect(t).toHaveAttribute("aria-expanded", "false");
  await expect(t).toBeFocused();
  await t.click();
  await page.mouse.click(5, 300);
  await expect(t).toHaveAttribute("aria-expanded", "false");
  await t.click();
  await page.getByRole("group", { name: "Account menu" }).getByRole("link", { name: "My Profile" }).click();
  await expect(page).toHaveURL(/\/en\/member\/profile$/);
  await expect(t).toHaveAttribute("aria-expanded", "false");
});

test("keyboard: the button opens it with Enter and the links and Sign out are reachable with Tab", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await trigger(page).focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("group", { name: "Account menu" });
  await expect(panel).toBeVisible();
  for (const name of ["My Profile", "Settings", "Back to website"]) {
    await page.keyboard.press("Tab");
    await expect(panel.getByRole("link", { name })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "Sign out" })).toBeFocused();
});

test("My Profile is reachable from the account menu on every member page and is not in the sidebar", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const slug of PAGES) {
    await page.goto(`/en/member/${slug}`);
    await trigger(page).click();
    await expect(page.getByRole("group", { name: "Account menu" }).getByRole("link", { name: "My Profile" })).toHaveAttribute("href", "/en/member/profile");
    await expect(page.locator("#member-sidebar").getByRole("link", { name: "My Profile" })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
});

test("Kiswahili labels; Sign out ends the session", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com", "sw");
  await trigger(page, "sw").click();
  const panel = page.getByRole("group", { name: "Menyu ya akaunti" });
  await expect(panel).toContainText("Mwanachama · Premium");
  await expect(panel.getByRole("navigation").getByRole("link")).toHaveText(["Wasifu Wangu", "Mipangilio", "Rudi kwenye tovuti"]);
  expect(await panel.innerText()).not.toMatch(/My Profile|Settings|Back to website/);
  await panel.getByRole("button", { name: "Ondoka" }).click();
  await expect(page).not.toHaveURL(/member\/dashboard/);
});
