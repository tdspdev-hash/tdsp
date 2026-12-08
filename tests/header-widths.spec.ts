import { expect, test } from "@playwright/test";

/* Sweeps the desktop header across widths, resizing the window itself, so the
   breakpoints are checked where the layout actually changes (not just at the
   seven project widths). Runs once (in the 1280 project). */
const WIDTHS = [900, 960, 1024, 1099, 1100, 1199, 1200, 1280, 1359, 1360, 1439, 1440, 1600];

const intersects = (a: DOMRect | { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test("desktop header adapts at every width without squeezing", async ({ page }, info) => {
  test.skip(info.project.name !== "w1280", "sweep runs once");
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/sw");
    const tag = `@${w}px`;

    const banner = page.getByRole("banner");
    const brand = banner.locator("a").first();
    const nav = page.locator("#site-nav");
    const join = banner.getByRole("link", { name: "Jiunge na TDSP" });

    const [bb, nb, jb] = [await brand.boundingBox(), await nav.boundingBox(), await join.boundingBox()];
    expect(bb && nb && jb, `${tag} header parts exist`).toBeTruthy();

    // 1. nothing is cut off at the right edge
    for (const [name, box] of [["brand", bb!], ["nav", nb!], ["join", jb!]] as const) {
      expect(box.x, `${tag} ${name} left`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${tag} ${name} right edge`).toBeLessThanOrEqual(w - 8);
    }

    // 2. no overlapping pieces
    expect(intersects(bb!, nb!), `${tag} brand overlaps nav`).toBe(false);
    expect(intersects(nb!, jb!), `${tag} nav overlaps join`).toBe(false);
    expect(intersects(bb!, jb!), `${tag} brand overlaps join`).toBe(false);

    // 3. every nav label is on one line
    const links = nav.locator("a, button[data-menu]");
    for (let i = 0; i < (await links.count()); i++) {
      expect((await links.nth(i).boundingBox())!.height, `${tag} nav link ${i}`).toBeLessThan(60);
    }

    // 4. layout tier: two rows below 1400, one row from 1400
    if (w < 1400) expect(nb!.y, `${tag} nav sits below the brand row`).toBeGreaterThanOrEqual(bb!.y + bb!.height - 1);
    else expect(Math.abs(nb!.y + nb!.height / 2 - (bb!.y + bb!.height / 2)), `${tag} one row`).toBeLessThan(40);

    // 5. branding: the full organisation name beside the logo at every width; no tagline in the header
    const full = banner.getByText("Today's Development and Skills Promotion Organization", { exact: true });
    const tagline = banner.getByText("Kilimo ni biashara, mkulima ni mwekezaji.", { exact: true });
    await expect(full, `${tag} full name`).toBeVisible();
    await expect(tagline, `${tag} no tagline`).toHaveCount(0);

    // 6. the page itself does not scroll sideways
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${tag} page overflow`).toBeLessThanOrEqual(0);
  }
});

test("compact header: the full organisation name sits beside the logo, on at most three lines", async ({ page }, info) => {
  const w = page.viewportSize()!.width;
  test.skip(w >= 900, "the desktop header is covered by the sweep above");
  for (const path of ["/sw", "/en"]) {
    await page.goto(path);
    const banner = page.getByRole("banner");
    const name = banner.getByText("Today's Development and Skills Promotion Organization", { exact: true });
    await expect(name, `${path} full name`).toBeVisible();
    const [nb, lb] = [await name.boundingBox(), await banner.locator("img").first().boundingBox()];
    expect(nb && lb, `${path} name and logo exist`).toBeTruthy();
    expect(nb!.x, `${path} name sits to the right of the logo`).toBeGreaterThanOrEqual(lb!.x + lb!.width - 1);
    expect(nb!.x + nb!.width, `${path} name stays inside the screen`).toBeLessThanOrEqual(w - 8);
    expect(nb!.height, `${path} at most three lines`).toBeLessThanOrEqual(3 * 18);
    await expect(banner.getByText("Kilimo ni biashara, mkulima ni mwekezaji.")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} page overflow`).toBeLessThanOrEqual(0);
  }
  void info;
});

test("TDSP is for everyone: no farming brand or slogan in titles or the footer", async ({ page }, info) => {
  test.skip(info.project.name !== "w1280", "wording check runs once");
  for (const path of ["/sw", "/en/contact", "/en/about", "/sw/kituo-cha-nyaraka"]) {
    await page.goto(path);
    await expect(page, path).not.toHaveTitle(/Farmers Value Chain/);
    await expect(page, path).toHaveTitle(/TDSP/);
    for (const text of ["Kilimo ni biashara", "Farming is a business"]) await expect(page.getByRole("contentinfo").getByText(text), `${path} ${text}`).toHaveCount(0);
  }
});
