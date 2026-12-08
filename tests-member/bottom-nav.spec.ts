import { expect, test, type Page } from "@playwright/test";

// Member bottom navigation with the Zaidi / More sheet. Local stand-in, not live Supabase.
const SHEET = [["requests", "service-requests", "Maombi ya Huduma"], ["markets", "markets", "Masoko"], ["training", "training", "Mafunzo"], ["documents", "documents", "Nyaraka"], ["entrepreneurship", "entrepreneurship", "Ujasiriamali"], ["jobs", "jobs", "Ajira"], ["settings", "settings", "Mipangilio"]];

async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const bar = (page: Page, lang = "sw") => page.getByRole("navigation", { name: lang === "sw" ? "Menyu ya chini ya mwanachama" : "Member bottom menu" });
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const isPhoneOrTablet = (w: number) => w < 900;

test("five items, in order, with the active route marked and the real unread count on Arifa", async ({ page }, info) => {
  test.skip(!isPhoneOrTablet(info.project.use.viewport!.width), "bottom bar is hidden from 900px");
  await signIn(page, "tdspdev+hai@gmail.com");
  const b = bar(page);
  await expect(b.getByRole("link").or(b.getByRole("button"))).toHaveText([/Dashibodi/, /Wasifu/, /Uanachama/, /Arifa/, /Zaidi/]);
  await expect(b.locator("[aria-current=page]")).toHaveText("Dashibodi");
  await expect(b.getByRole("link", { name: /Arifa/ }).locator("[aria-label]")).toHaveText("2");
  for (const [slug, label] of [["profile", "Wasifu"], ["membership", "Uanachama"], ["notifications", "Arifa"]]) {
    await b.getByRole("link", { name: new RegExp(label) }).click();
    await expect(page).toHaveURL(new RegExp(`/member/${slug}$`));
    await expect(b.locator("[aria-current=page]")).toContainText(label);
  }
  await noOverflow(page);
});

test("no unread notifications: no badge on Arifa", async ({ page }, info) => {
  test.skip(!isPhoneOrTablet(info.project.use.viewport!.width), "bottom bar is hidden from 900px");
  await signIn(page, "tdspdev+premium@gmail.com");
  await expect(bar(page).getByRole("link", { name: /Arifa/ }).locator("[aria-label]")).toHaveCount(0);
});

test("Zaidi opens a sheet with the other seven pages; each item navigates, closes it and highlights Zaidi", async ({ page }, info) => {
  test.skip(!isPhoneOrTablet(info.project.use.viewport!.width), "bottom bar is hidden from 900px");
  await signIn(page, "tdspdev+hai@gmail.com");
  const more = bar(page).getByRole("button", { name: /Zaidi/ });
  const sheet = page.getByRole("dialog", { name: "Menyu ya Zaidi" });
  await expect(sheet).toBeHidden();
  for (const [, slug, label] of SHEET) {
    await more.click();
    await expect(sheet).toBeVisible();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(sheet.getByRole("link")).toHaveText(SHEET.map((x) => x[2]));
    expect(await sheet.getByRole("link").evaluateAll((els) => els.every((e) => e.getBoundingClientRect().height >= 44))).toBe(true);
    await sheet.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`/member/${slug}$`));
    await expect(sheet).toBeHidden();
    await expect(more).toHaveClass(/active/);
    await more.click();
    await expect(sheet.locator("[aria-current=page]")).toHaveText(label);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await noOverflow(page);
  }
  // Not highlighted on a main page.
  await bar(page).getByRole("link", { name: /Dashibodi/ }).click();
  await expect(more).not.toHaveClass(/active/);
});

test("Zaidi: closes with the close button and the backdrop; keyboard reaches it and returns focus", async ({ page }, info) => {
  test.skip(!isPhoneOrTablet(info.project.use.viewport!.width), "bottom bar is hidden from 900px");
  await signIn(page, "tdspdev+hai@gmail.com");
  const more = bar(page).getByRole("button", { name: /Zaidi/ });
  const sheet = page.getByRole("dialog", { name: "Menyu ya Zaidi" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Funga" }).click();
  await expect(sheet).toBeHidden();
  await more.click();
  await page.mouse.click(5, 5); // backdrop
  await expect(sheet).toBeHidden();
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Funga" })).toBeFocused(); // focus moves into the sheet
  await page.keyboard.press("Tab");
  await expect(sheet.getByRole("link").first()).toBeFocused(); // and stays inside it
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("English labels; the bar is clear of the content at the end of the page", async ({ page }, info) => {
  test.skip(!isPhoneOrTablet(info.project.use.viewport!.width), "bottom bar is hidden from 900px");
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/profile");
  const b = bar(page, "en");
  await expect(b.getByRole("link").or(b.getByRole("button"))).toHaveText([/Dashboard/, /Profile/, /Membership/, /Notifications|Alerts/, /More/]);
  await b.getByRole("button", { name: /More/ }).click();
  await expect(page.getByRole("dialog", { name: "More menu" }).getByRole("link")).toHaveText(["My Service Requests", "Markets", "Training", "Documents", "Entrepreneurship", "Jobs", "Settings"]);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const barTop = (await b.boundingBox())!.y;
  const footerBottom = (await page.getByRole("contentinfo").boundingBox())!.y + (await page.getByRole("contentinfo").boundingBox())!.height;
  expect(footerBottom).toBeLessThanOrEqual(barTop + 2);
});

test("desktop keeps the full sidebar and shows no bottom bar or sheet", async ({ page }, info) => {
  test.skip(isPhoneOrTablet(info.project.use.viewport!.width), "desktop only");
  await signIn(page, "tdspdev+hai@gmail.com");
  await expect(bar(page)).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Menyu ya mwanachama" }).getByRole("link")).toHaveCount(10); // My Profile moved to the header account menu
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("every destination exists and loads (all of them)", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const slug of ["dashboard", "profile", "membership", "notifications", ...SHEET.map((s) => s[1])]) {
    const res = await page.goto(`/sw/member/${slug}`);
    expect(res?.status(), slug).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
