import { expect, test, type Page } from "@playwright/test";

// Real device-sized viewports (not page-height captures): the fixed bottom bar, footer reachability and the desktop
// sidebar's own scrolling. Local stand-in (tests-member/fake-supabase.mjs), not live Supabase.
async function signIn(page: Page, email: string) {
  await page.goto("/en/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Sign in|Log in/i }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const PHONES = [[360, 800], [390, 844], [412, 915], [768, 1024]] as const;
for (const [w, h] of PHONES) {
  for (const path of ["dashboard", "profile", "notifications", "jobs"]) {
    test(`bottom bar at ${w}x${h} on ${path}: stays at the viewport bottom, footer and last content reachable, nothing covered`, async ({ page }, info) => {
      test.skip(info.project.name !== "phone", "viewport is set explicitly; run once");
      await page.setViewportSize({ width: w, height: h });
      await signIn(page, "tdspdev+hai@gmail.com");
      await page.goto(`/en/member/${path}`);
      const bar = page.getByRole("navigation", { name: "Member bottom menu" });
      await expect(bar).toBeVisible();
      // Scroll with the real mouse wheel in steps, checking the bar never moves.
      await page.mouse.move(w / 2, h / 2);
      for (let i = 0; i < 40; i++) {
        await page.mouse.wheel(0, 400);
        const b = (await bar.boundingBox())!;
        expect(Math.round(b.y + b.height)).toBe(h);
        if (await page.evaluate(() => Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight)) break;
      }
      await page.waitForTimeout(150);
      const m = await page.evaluate(() => {
        const barEl = document.querySelector('nav[aria-label="Member bottom menu"]')!.getBoundingClientRect();
        const footer = document.querySelector("footer")!.getBoundingClientRect();
        // Every visible interactive/text element in the last screen must end above the bar's top edge.
        const hidden = [...document.querySelectorAll("main a, main button, main input, footer a, footer p, footer small")]
          .map((e) => ({ r: e.getBoundingClientRect(), t: (e.textContent || "").trim().slice(0, 30) }))
          .filter(({ r }) => r.height > 0 && r.top < barEl.bottom && r.bottom > barEl.top && r.top < innerHeight && r.bottom > 0)
          .filter(({ r }) => !(r.top >= barEl.top)) // elements that start above the bar but run under it
          .map(({ t }) => t);
        return { barTop: barEl.top, footerBottom: footer.bottom, hidden, atBottom: Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight };
      });
      expect(m.atBottom).toBe(true);
      expect(m.footerBottom).toBeLessThanOrEqual(m.barTop + 1);
      expect(m.hidden).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      // The bar still works after scrolling.
      await bar.getByRole("link", { name: /Profile/ }).click();
      await expect(page).toHaveURL(/member\/profile$/);
    });
  }
}

const DESKTOPS = [[1280, 800], [1280, 650], [1440, 900]] as const;
for (const [w, h] of DESKTOPS) {
  test(`sidebar at ${w}x${h}: menu scrolls on its own, profile, every item and Sign out reachable, Sign out never covers anything`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport is set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/en/member/dashboard");
    const side = page.locator("#member-sidebar");
    const region = side.locator("[class*=scroll]").first();
    const items = page.getByRole("navigation", { name: "Member menu" }).locator("a");
    const signOut = side.locator("button").last();
    const box = async (loc: ReturnType<Page["locator"]>) => (await loc.boundingBox())!;
    const within = (b: { y: number; height: number }, outer: { y: number; height: number }) => b.y >= outer.y - 1 && b.y + b.height <= outer.y + outer.height + 1;
    const overlapsSignOut = async () => {
      const so = await box(signOut);
      const rg = await box(region);
      expect(rg.y + rg.height).toBeLessThanOrEqual(so.y + 1); // the scroll region ends above the Sign out row
      // Only the VISIBLE part of an item counts: what the region clips cannot be covered by anything.
      const boxes = await side.evaluate((el, reg) => [...el.querySelectorAll("nav a, nav button, [class*=support], [class*=support] *")].map((n) => { const r = n.getBoundingClientRect(); return { top: Math.max(r.top, reg.top), bottom: Math.min(r.bottom, reg.bottom), t: (n.textContent || "").trim().slice(0, 20) }; }).filter((r) => r.bottom > r.top), { top: rg.y, bottom: rg.y + rg.height });
      return boxes.filter((r) => r.bottom > so.y + 1 && r.top < so.y + so.height - 1).map((r) => r.t);
    };
    // Rest: the page does not scroll; profile and Sign out are inside the viewport and the sidebar; nothing is covered.
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(within(await box(side.locator("strong").first()), { y: 0, height: h })).toBe(true);
    expect(within(await box(signOut), await box(side))).toBe(true);
    expect((await box(signOut)).y + (await box(signOut)).height).toBeLessThanOrEqual(h);
    expect(await overlapsSignOut()).toEqual([]);
    // The menu region scrolls by itself (real wheel) while the page and the Sign out row stay put.
    const sa = await region.evaluate((e) => ({ scrollable: e.scrollHeight > e.clientHeight, client: e.clientHeight, scroll: e.scrollHeight }));
    const soBefore = await box(signOut);
    const seen = new Set<number>();
    const count = await items.count();
    const rb = await box(region);
    await page.mouse.move(rb.x + 60, rb.y + 60);
    for (let step = 0; step < 12; step++) {
      for (let i = 0; i < count; i++) if (within(await box(items.nth(i)), rb)) seen.add(i);
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(40);
    }
    expect(seen.size).toBe(count);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    const soAfter = await box(signOut);
    expect(Math.round(soAfter.y)).toBe(Math.round(soBefore.y));
    // End of the menu: support info visible inside the region, Sign out still reachable, still nothing covered.
    const support = await box(side.locator("[class*=support]").first());
    expect(within(support, await box(region))).toBe(true);
    expect(await overlapsSignOut()).toEqual([]);
    await expect(signOut).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    test.info().annotations.push({ type: "sidebar", description: `${w}x${h} menuScrollable=${sa.scrollable} client=${sa.client} scroll=${sa.scroll} signOut=${Math.round(soBefore.y)}-${Math.round(soBefore.y + soBefore.height)}` });
  });
}
