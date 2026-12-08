import { expect, test, type Page } from "@playwright/test";

// The one shared member sidebar (components/member/layout/MemberSidebar.tsx). Local stand-in, synthetic members.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const side = (page: Page) => page.locator("#member-sidebar");
async function open(page: Page) {
  const burger = page.locator("button[aria-controls=member-sidebar]");
  if ((await burger.isVisible()) && (await side(page).getAttribute("data-open")) !== "true") await burger.click();
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

const PAGES: [string, string][] = [["dashboard", "Dashibodi"], ["profile", "Wasifu Wangu"], ["membership", "Uanachama Wangu"], ["service-requests", "Maombi ya Huduma"], ["markets", "Masoko"], ["training", "Mafunzo"], ["documents", "Nyaraka"], ["jobs", "Tafuta Ajira"], ["notifications", "Arifa"], ["settings", "Mipangilio"]];

test("the same sidebar is on all ten pages, with the right item active and the member's own profile", async ({ page }, info) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const [slug, label] of PAGES) {
    await page.goto(`/sw/member/${slug}`);
    await open(page);
    await expect(side(page)).toHaveCount(1);
    // My Profile is in the header account menu, so no sidebar item is current on that page.
    if (slug === "profile") await expect(side(page).getByRole("link", { name: /Wasifu Wangu/ })).toHaveCount(0);
    else await expect(side(page).locator("[aria-current=page]")).toHaveText(new RegExp(`^${label}`));
    await expect(side(page).locator("strong").first()).not.toHaveText("");
    await expect(side(page)).toContainText("Mwanachama · Hai");
    await expect(side(page).getByRole("button", { name: "Toka (Logout)" })).toBeVisible();
    await noOverflow(page);
    if (info.project.name === "desktop") await page.screenshot({ path: `docs/SCREENSHOTS/MEMBERS-DASHBOARD/Sidebar/${slug}-1440.png` });
    if (info.project.name !== "desktop") { await page.keyboard.press("Escape"); await expect(side(page)).toHaveAttribute("data-open", "false"); }
  }
});

test("Ajira menu: auto-expands inside Ajira, collapses and expands by button, three working sub-pages", async ({ page }) => {
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await page.goto("/sw/member/markets");
  await open(page);
  await expect(side(page).getByRole("link", { name: "Tafuta Ajira" })).toHaveCount(0);
  const toggle = side(page).getByRole("button", { name: /menyu ya Ajira/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  for (const [name, url] of [["Kazi Nilizohifadhi", /member\/jobs\/saved$/], ["Maombi Yangu", /member\/jobs\/applications$/], ["Tafuta Ajira", /member\/jobs$/]] as const) {
    await open(page);
    if ((await side(page).getByRole("link", { name }).count()) === 0) await side(page).getByRole("button", { name: /menyu ya Ajira/ }).click();
    await side(page).getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await open(page);
    await expect(side(page).getByRole("button", { name: /menyu ya Ajira/ })).toHaveAttribute("aria-expanded", "true");
    await expect(side(page).locator("[aria-current=page]")).toHaveText(name);
    await noOverflow(page);
  }
});

test("mobile drawer: hamburger opens it, overlay and Escape close it, choosing a page closes it, the bottom bar stays", async ({ page }, info) => {
  test.skip(info.project.name === "desktop", "below 900px only");
  await signIn(page, "tdspdev+hai@gmail.com");
  const burger = page.locator("button[aria-controls=member-sidebar]");
  await burger.click();
  await expect(side(page)).toHaveAttribute("data-open", "true");
  await page.waitForTimeout(600); // let the slide-in finish
  await page.screenshot({ path: `docs/SCREENSHOTS/MEMBERS-DASHBOARD/Sidebar/drawer-${info.project.name}.png` });
  await page.mouse.click(page.viewportSize()!.width - 5, 300);
  await expect(side(page)).toHaveAttribute("data-open", "false");
  await burger.click();
  await page.keyboard.press("Escape");
  await expect(side(page)).toHaveAttribute("data-open", "false");
  await burger.click();
  await side(page).getByRole("link", { name: "Masoko" }).click();
  await expect(page).toHaveURL(/member\/markets$/);
  await expect(side(page)).toHaveAttribute("data-open", "false");
  await expect(page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" })).toBeVisible();
});

test("logout from the sidebar ends the session; English labels", async ({ page }, info) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/dashboard");
  await open(page);
  await expect(side(page).getByRole("link")).toContainText(["Dashboard", "My Membership", "My Service Requests", "Markets", "Training", "Documents", "Jobs and Opportunities", "Notifications", "Settings"]);
  await expect(side(page).getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.goto("/sw/member/dashboard");
  await open(page);
  await side(page).getByRole("button", { name: "Toka (Logout)" }).click();
  await expect(page).toHaveURL(/\/sw\/login$/);
  void info;
});
