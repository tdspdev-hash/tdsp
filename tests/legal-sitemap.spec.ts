import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "/en/privacy-policy", h1: "Privacy Policy", other: "/en/terms-and-conditions" },
  { path: "/sw/sera-ya-faragha", h1: "Sera ya Faragha", other: "/sw/masharti-na-vigezo" },
  { path: "/en/terms-and-conditions", h1: "Terms and Conditions", other: "/en/privacy-policy" },
  { path: "/sw/masharti-na-vigezo", h1: "Masharti na Vigezo", other: "/sw/sera-ya-faragha" },
];

for (const p of PAGES) {
  test(`legal page ${p.path}: heading, contact route, cross link, no overflow`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.getByRole("heading", { level: 1, name: p.h1 })).toBeVisible();
    await expect(page.locator(`a[href="${p.other}"]`).first()).toBeVisible();
    await expect(page.locator("article a[href^='mailto:']").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("the other language's address redirects to the right page", async ({ page }) => {
  await page.goto("/sw/privacy-policy");
  await expect(page).toHaveURL(/\/sw\/sera-ya-faragha$/);
  await page.goto("/en/masharti-na-vigezo");
  await expect(page).toHaveURL(/\/en\/terms-and-conditions$/);
});

test("the privacy page says data is not sold, names the technology providers and promises nothing unapproved", async ({ page }) => {
  await page.goto("/en/privacy-policy");
  const text = (await page.locator("article").innerText()).toLowerCase();
  for (const word of ["does not sell", "vercel", "supabase", "gmail"]) expect(text).toContain(word);
  expect(text).not.toMatch(/\bkampuni\b|\bcompany\b/);
});

test("footer links to both legal pages", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("footer a[href='/en/privacy-policy']")).toBeVisible();
  await expect(page.locator("footer a[href='/en/terms-and-conditions']")).toBeVisible();
});

test("sitemap is valid XML with language alternates and no private routes", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain("<urlset");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(locs.length).toBeGreaterThan(20);
  expect(new Set(locs).size).toBe(locs.length);
  for (const l of locs) expect(l).not.toMatch(/\/(login|join|forgot-password|reset-password|member|staff|agent|account|akaunti|coming-soon|api)(\/|$)/);
  for (const l of ["/en/privacy-policy", "/sw/sera-ya-faragha", "/en/membership", "/sw/uanachama"]) expect(locs).toContain(l);
  expect(xml).toContain('hreflang="sw"');
  for (const l of locs) expect((await request.get(l)).status()).toBe(200);
});

test("health endpoint reports only status and version", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["status", "version"]);
  expect(body.status).toBe("ok");
});

test("a Content-Security-Policy header is sent and allows no wildcard or eval", async ({ request }) => {
  const res = await request.get("/en");
  const csp = res.headers()["content-security-policy"] ?? res.headers()["content-security-policy-report-only"] ?? "";
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain("unsafe-eval");
  expect(csp).not.toMatch(/\s\*[\s;]|https:\s*;|\*\.\w/);
});
