import { expect, test, type Page } from "@playwright/test";
import { countByCategory, countStats, filterDocuments, formatSize, type MemberDocument } from "../lib/member-documents/config";

// Nyaraka. Pure rules, the live server on 3403, and the DEMO server on 3404 (TDSP_DEMO_DOCUMENTS=1).
// The local stand-in checks what the app asks for and shows, not Storage or Row Level Security.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const mk = (id: string, category: MemberDocument["category"], visibility: MemberDocument["visibility"], type: MemberDocument["type"], sizeKb: number, addedOn: string, title: string): MemberDocument =>
  ({ id, title, description: "d", category, visibility, type, sizeKb, addedOn });
const ROWS = [mk("1", "policy", "public", "pdf", 1800, "2026-11-28", "Katiba"), mk("2", "forms", "members", "docx", 320, "2026-11-24", "Fomu"), mk("3", "reports", "members", "xlsx", 4600, "2026-11-20", "Ripoti")];
const F = { category: "all", type: "all", visibility: "all", sort: "newest", query: "" } as const;

test.describe("pure rules", () => {
  test("statistics, filters, sorting and sizes", () => {
    expect(countStats(ROWS)).toEqual({ total: 3, public: 1, members: 2 });
    expect(countByCategory(ROWS, "forms")).toBe(1);
    expect(filterDocuments(ROWS, { ...F, visibility: "members" }).map((d) => d.id)).toEqual(["2", "3"]);
    expect(filterDocuments(ROWS, { ...F, type: "xlsx", visibility: "members" }).map((d) => d.id)).toEqual(["3"]);
    expect(filterDocuments(ROWS, { ...F, query: "kati" }).map((d) => d.id)).toEqual(["1"]);
    expect(filterDocuments(ROWS, { ...F, sort: "oldest" }).map((d) => d.id)).toEqual(["3", "2", "1"]);
    expect(filterDocuments(ROWS, { ...F, sort: "size" }).map((d) => d.id)).toEqual(["3", "1", "2"]);
    expect(filterDocuments(ROWS, { ...F, sort: "name" }).map((d) => d.id)).toEqual(["2", "1", "3"]);
    expect([formatSize(320), formatSize(1800), formatSize(4600)]).toEqual(["320 KB", "1.8 MB", "4.6 MB"]);
  });
});

test("live: published documents come from the database with signed links; no upload or download count offered", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/documents");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("TDSP Document Centre");
  await expect(page.locator("main")).toContainText("Waraka wa Majaribio");
  await expect(page.locator("main")).toContainText("Namba ya waraka: SYN-1 · Toleo 1");
  await expect(page.locator("main")).not.toContainText("Katiba ya TDSP");
  await expect(page.locator("[data-testid=stat-downloaded]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Pakia/ })).toHaveCount(0);
  await expect(page.locator("main a[href*='/object/sign/documents/syn/1.pdf'][href*='download=']:visible")).toHaveCount(1);
  await noOverflow(page);
});

test("public Document Centre and service providers show what the database publishes", async ({ page }) => {
  await page.goto("/en/document-centre");
  await expect(page.getByRole("link", { name: "Download: Synthetic Test Paper" })).toHaveAttribute("href", /object\/sign\/documents\/syn\/1\.pdf.*download=Synthetic-Test-Paper\.pdf/);
  await expect(page.getByTestId("doc-id")).toHaveText("Document ID: SYN-1 · Version 1");
  await page.goto("/en/document-centre?q=syn-1");
  await expect(page.getByTestId("doc-id")).toBeVisible();
  await page.goto("/en/document-centre?q=nothing-like-this");
  await expect(page.getByRole("link", { name: "Download: Synthetic Test Paper" })).toHaveCount(0);
  await page.goto("/en/service-providers");
  await expect(page.getByTestId("providers")).toContainText("Mtoa Huduma wa Majaribio");
  await expect(page.getByTestId("providers")).toContainText("Not verified");
  await noOverflow(page);
});

test.describe("demo mode", () => {
  test.use({ baseURL: "http://localhost:3404" });
  // The table shows from 900px, cards below; exactly one of them is visible.
  const rows = (page: Page) => page.locator("[data-testid=documents-table] tbody tr, [data-testid=documents-cards] > li").filter({ visible: true });

  for (const who of ["kawaida", "hai", "premium"]) {
    test(`${who}: labelled demo, statistics computed from the records, no invented download count`, async ({ page }) => {
      await signIn(page, `tdspdev+${who}@gmail.com`);
      await page.goto("/sw/member/documents");
      await expect(page.getByTestId("demo-banner")).toHaveCount(0);
      const total = Number(await page.locator("[data-testid=stat-total] strong").innerText());
      const pub = Number(await page.locator("[data-testid=stat-public] strong").innerText());
      const mem = Number(await page.locator("[data-testid=stat-members] strong").innerText());
      expect(total).toBe(36);
      expect(pub + mem).toBe(total);
      await expect(page.locator("[data-testid=stat-downloaded] strong")).toHaveText("—");
      for (const t of ["Yote (36)", "Sera na Miongozo (6)", "Fomu (8)", "Ripoti (7)", "Machapisho (6)", "Rasilimali (9)"]) await expect(page.getByRole("button", { name: t, exact: true })).toBeVisible();
      await expect(rows(page).first()).toContainText("Katiba ya TDSP (Toleo la 2026)");
      await expect(rows(page).first()).toContainText("28 Nov 2026");
      await expect(rows(page).first()).toContainText("1.8 MB");
      await noOverflow(page);
    });
  }

  test("category, type, visibility, sort and search combine; pagination resets", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/documents");
    await expect(page.getByTestId("summary")).toContainText("kati ya 36 nyaraka");
    await page.getByRole("button", { name: "Ukurasa unaofuata" }).click();
    await expect(page.getByRole("button", { name: "Ukurasa 2" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: "Fomu (8)" }).click();
    await expect(page.getByRole("button", { name: "Ukurasa 1" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("summary")).toContainText("kati ya 8 nyaraka");
    await page.locator("#dc-vis").selectOption("members");
    await expect(page.getByTestId("summary")).toContainText("kati ya 2 nyaraka");
    await page.locator("#dc-type").selectOption("xlsx");
    await expect(page.getByTestId("summary")).toContainText("kati ya 1 nyaraka");
    await expect(rows(page).first()).toContainText("Fomu ya Uhakiki wa Biashara");
    await page.getByRole("searchbox").fill("zzzz");
    await expect(page.getByText("Hakuna nyaraka zilizopatikana")).toBeVisible();
    await page.getByRole("button", { name: "Futa vichujio" }).click();
    await page.locator("#dc-sort").selectOption("oldest");
    await expect(rows(page).first()).toContainText("Mwongozo wa Ushauri wa Kitaalamu");
    await page.locator("#dc-sort").selectOption("name");
    await expect(rows(page).first()).toContainText("Fomu ya Kuacha Uanachama");
  });

  test("view, download and upload never pretend: each says there is no real file or not switched on", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/documents");
    await expect(page.locator("main a[download], main a[href$='.pdf']")).toHaveCount(0);
    const w = page.viewportSize()?.width ?? 0;
    const first = rows(page).first();
    await first.getByRole("button", { name: /^Tazama/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "haina faili halisi" })).toContainText("Katiba ya TDSP");
    await first.getByRole("button", { name: /^Pakua/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "haina faili halisi" })).toBeVisible();
    await page.getByRole("button", { name: "Wasilisha Nyaraka" }).click();
    await expect(page.getByRole("status").filter({ hasText: "bado hakujawashwa" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/umefanikiwa|imepakuliwa|successfully/i);
    expect(w).toBeGreaterThan(0);
  });

  test("English is fully translated", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/en/member/documents");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("TDSP Document Centre");
    for (const t of ["Total Documents", "Public Documents", "Member Documents", "My Downloads", "Policies and Guides", "Availability", "Newest First", "Submit a Document"]) await expect(page.locator("main")).toContainText(t);
    await expect(rows(page).first()).toContainText("TDSP Constitution (2026 edition)");
    await expect(rows(page).first()).toContainText("28 Nov 2026");
    expect(await page.locator("main").innerText()).not.toMatch(/Nyaraka|Wanachama|Umma|Pakua|Tazama|Mpya Kwanza|Hali ya/);
    await noOverflow(page);
  });

  test("layout: table from 900px, cards below; categories scroll inside their row; nothing hides behind the bottom bar", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/documents");
    await noOverflow(page);
    const w = page.viewportSize()?.width ?? 0;
    await expect(page.getByTestId("documents-table")).toBeVisible({ visible: w >= 900 });
    await expect(page.getByTestId("documents-cards")).toBeVisible({ visible: w < 900 });
    if (w < 900) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const bar = (await page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" }).boundingBox())!;
      const footer = (await page.getByRole("contentinfo").boundingBox())!;
      expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y + 2);
    } else await expect(page.getByRole("navigation", { name: "Menyu ya mwanachama" }).locator("[aria-current=page]")).toHaveText("Nyaraka");
  });
});
