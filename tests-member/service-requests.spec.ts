import { expect, test, type Page } from "@playwright/test";
import { allowedTypes, countStats, filterRequests, groupOf, pageCount, type ServiceRequest } from "../lib/service-requests/config";
import { validateRequest } from "../components/member/requests/RequestForm";
import { pageWindow } from "../components/member/requests/RequestsView";

// Maombi ya Huduma against the LOCAL stand-in (synthetic data, no RLS): proves what the app asks for and shows.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 900;
const rows = (page: Page) => (wide(page) ? page.locator("[data-testid=request-table] tbody tr") : page.locator("[data-testid=request-cards] > li"));
const stat = (page: Page, k: string) => page.locator(`[data-testid=stat-${k}] strong`);
const goto = (page: Page, path = "/sw/member/service-requests") => page.goto(path);

const mk = (n: number, type: ServiceRequest["type"], status: ServiceRequest["status"], subject: string): ServiceRequest => ({ id: String(n), reference: `SRV/000${n}/2026`, type, subject, description: null, status, stage: null, createdAt: "2026-11-01T00:00:00Z", updatedAt: null });
const SAMPLE = [mk(1, "training", "completed", "Usajili"), mk(2, "other", "in_review", "Msaada"), mk(3, "other", "in_progress", "Ushauri"), mk(4, "membership", "rejected", "Cheti"), mk(5, "membership", "submitted", "Barua")];
const label = (t: string) => ({ training: "Mafunzo", other: "Nyingine", membership: "Uanachama" })[t] ?? t;
const F = { group: "all", type: "all", status: "all", query: "", typeLabel: label } as const;

test.describe("pure rules", () => {
  test("statistics come from the records and groups add up", () => {
    expect(countStats(SAMPLE)).toEqual({ total: 5, completed: 1, ongoing: 3, rejected: 1 });
    expect(groupOf("submitted")).toBe("ongoing");
  });
  test("tab, type, status and search filters", () => {
    expect(filterRequests(SAMPLE, { ...F, group: "ongoing" })).toHaveLength(3);
    expect(filterRequests(SAMPLE, { ...F, type: "other" }).map((r) => r.id)).toEqual(["2", "3"]);
    expect(filterRequests(SAMPLE, { ...F, status: "rejected" })).toHaveLength(1);
    expect(filterRequests(SAMPLE, { ...F, query: "srv/0003" }).map((r) => r.id)).toEqual(["3"]);
    expect(filterRequests(SAMPLE, { ...F, query: "mafunzo" }).map((r) => r.id)).toEqual(["1"]);
    expect(filterRequests(SAMPLE, { ...F, query: "zzz" })).toHaveLength(0);
  });
  test("pagination maths and compact page list", () => {
    expect(pageCount(0, 5)).toBe(1);
    expect(pageCount(8, 3)).toBe(3);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
  });
  test("only server-approved entitlements make a type requestable (inheritance is applied by the server)", () => {
    expect(allowedTypes([])).toEqual([]);
    expect(allowedTypes([{ key: "member.profile" }])).toEqual([]);
    expect(allowedTypes([{ key: "member.training.general" }])).toEqual(["training"]);
    expect(allowedTypes([{ key: "member.training.general" }, { key: "member.business_support" }])).toEqual(["financial_linkage", "training"]);
  });
  test("form validation refuses missing, short, long and not-allowed input", () => {
    expect(validateRequest({ type: "", subject: "ab", description: "" }, ["training"])).toEqual({ type: "type", subject: "subjectShort" });
    expect(validateRequest({ type: "market", subject: "Habari", description: "" }, ["training"])).toEqual({ type: "notAllowed" });
    expect(validateRequest({ type: "training", subject: "x".repeat(151), description: "y".repeat(2001) }, ["training"])).toEqual({ subject: "subjectLong", description: "descLong" });
    expect(validateRequest({ type: "training", subject: "Mafunzo", description: "" }, ["training"])).toEqual({});
  });
});

test("Hai: own requests, statistics from the records, no demo content", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await goto(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Maombi ya Huduma");
  await expect(page.locator("main")).toContainText("Omba na ufuatilie huduma ulizoomba kutoka TDSP.");
  await expect(stat(page, "total")).toHaveText("7");
  await expect(stat(page, "completed")).toHaveText("2");
  await expect(stat(page, "ongoing")).toHaveText("4");
  await expect(stat(page, "rejected")).toHaveText("1");
  await expect(page.getByRole("button", { name: "Yote (7)" })).toBeVisible();
  await expect(page.locator("[data-testid=demo-banner]")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("maonyesho");
  await expect(page.locator("main")).not.toContainText("(kawaida)");
  await noOverflow(page);
});

test("pagination follows the filtered records", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await goto(page);
  const size = (page.viewportSize()?.width ?? 0) < 640 ? 3 : 5;
  await expect(rows(page)).toHaveCount(size);
  await expect(page.getByTestId("summary")).toHaveText(`Inaonyesha 1–${size} kati ya 7 maombi`);
  await page.getByRole("button", { name: "Ukurasa unaofuata" }).click();
  await expect(page.getByTestId("summary")).toContainText(size === 5 ? "6–7 kati ya 7" : "4–6 kati ya 7");
  await page.getByRole("button", { name: "Yaliyokamilika (2)" }).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole("navigation", { name: "Kurasa", exact: true })).toHaveCount(0);
  await noOverflow(page);
});

test("tabs, search and the two dropdown filters all work, and filters can be cleared", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await goto(page);
  await page.getByRole("button", { name: "Yamekataliwa (1)" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("SRV/0003/2026");
  await page.getByRole("button", { name: "Yote (7)" }).click();
  await page.getByRole("searchbox").fill("srv/0004");
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("searchbox").fill("Ushauri");
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await page.locator("#rq-type").selectOption("other");
  await expect(rows(page)).toHaveCount(2);
  await page.locator("#rq-status").selectOption("ongoing");
  await expect(rows(page)).toHaveCount(1);
  await page.locator("#rq-status").selectOption("completed");
  await expect(page.getByText("Hakuna maombi yanayolingana")).toBeVisible();
  await page.getByRole("button", { name: "Ondoa vichujio" }).click();
  await expect(page.getByTestId("summary")).toContainText("kati ya 7 maombi");
});

test("own-record isolation; D-8: every category is offered to every active member", async ({ page }) => {
  const all = ["Uanachama", "Mradi / Pendekezo", "Financial Linkage (Uunganishaji wa Fedha)", "Masoko", "Mafunzo", "Nyingine"];
  const cases = [
    { email: "tdspdev+kawaida@gmail.com", only: "SRV/0001/2026", total: "1", options: all, not: [] as string[] },
    { email: "tdspdev+hai@gmail.com", only: "SRV/0007/2026", total: "7", options: all, not: [] as string[] },
    { email: "tdspdev+premium@gmail.com", only: null, total: "0", options: all, not: [] as string[] },
  ];
  for (const c of cases) {
    await signIn(page, c.email);
    await goto(page);
    await expect(stat(page, "total")).toHaveText(c.total);
    if (c.only) await expect(page.locator("main")).toContainText(c.only);
    await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
    const dialog = page.getByRole("dialog");
    const opts = await dialog.locator("select option").allTextContents();
    for (const o of c.options) expect(opts).toContain(o);
    for (const o of c.not) expect(opts).not.toContain(o);
    await dialog.getByRole("button", { name: "Ghairi" }).click();
    await page.context().clearCookies();
  }
  // Another member's request id is a 404 for everyone else.
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await page.goto("/sw/member/service-requests/00000000-0000-4000-9000-0000c2000001");
  await expect(page.locator("body")).toContainText("404");
  await expect(page.locator("body")).not.toContainText("Cheti cha Uanachama (hai)");
});

test("Premium has no requests yet: an honest empty state", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await goto(page);
  await expect(page.getByText("Bado hujatuma ombi lolote la huduma")).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
});

test("D-8: every active member may request every category; no restricted state is shown", async ({ page }) => {
  await signIn(page, "member@example.com");
  await goto(page);
  await expect(page.getByTestId("restricted")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Omba Huduma Mpya" })).toBeEnabled();
  await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
  await expect(page.getByRole("dialog").locator("select option")).toHaveCount(7); // placeholder + six categories
});

test("backend not switched on, and load errors, are stated plainly", async ({ page }) => {
  await signIn(page, "reqmissing@example.com");
  await goto(page);
  await expect(page.getByText("Huduma ya maombi bado haijawashwa.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Omba Huduma Mpya" })).toBeDisabled();
  await page.context().clearCookies();
  await signIn(page, "reqerror@example.com");
  await goto(page);
  await expect(page.locator("main [role=alert]")).toContainText("Hatukuweza kupakia maombi yako.");
  await expect(page.getByRole("button", { name: "Jaribu tena" })).toBeVisible();
});

test("details of an own request", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await goto(page);
  await rows(page).first().getByRole("link", { name: /Tazama/ }).click();
  await expect(page).toHaveURL(/service-requests\/00000000-0000-4000-9000-0000c2/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SRV/0007/2026");
  await expect(page.locator("main")).toContainText("Ushauri wa Hai");
  await expect(page.locator("main")).toContainText("Maelezo ya majaribio 7");
  await expect(page.locator("main")).toContainText("Hakuna historia iliyorekodiwa bado.");
  await expect(page.locator("[data-testid=demo-banner]")).toHaveCount(0);
});

test("new request: validation messages, then a real submission through the stand-in", async ({ page }) => {
  await signIn(page, "reqsubmit@example.com"); // its own stand-in account: submitting changes the stand-in's stored list
  await goto(page);
  await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Tuma Ombi" }).click();
  await expect(dialog).toContainText("Chagua aina ya huduma.");
  await expect(dialog).toContainText("Mada iwe na angalau herufi 3.");
  await dialog.getByLabel("Aina ya Huduma").selectOption("training");
  await dialog.getByLabel("Mada ya Ombi").fill("Mafunzo mapya");
  await dialog.getByRole("button", { name: "Tuma Ombi" }).click();
  await expect(dialog).toContainText(/Ombi lako limetumwa\. Namba ya ombi: SRV\/\d{4}\/2026/);
});

test("English switches the whole page", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await goto(page, "/en/member/service-requests");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Service Requests");
  for (const t of ["Total Requests", "Rejected", "New Service Request", "Service Type"]) await expect(page.locator("main")).toContainText(t);
  await expect(page.getByTestId("summary")).toContainText("Showing 1–");
  await expect(page.locator("main")).not.toContainText("Maombi");
});

test("layout: table from 900px, cards below; nothing overflows; the bottom bar never covers the last control", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await goto(page);
  await expect(page.locator("[data-testid=request-table]")).toBeVisible({ visible: wide(page) });
  await expect(page.locator("[data-testid=request-cards]")).toBeVisible({ visible: !wide(page) });
  await noOverflow(page);
  if (!wide(page) && (page.viewportSize()?.width ?? 0) < 640) {
    const last = page.getByTestId("summary");
    await last.scrollIntoViewIfNeeded();
    const b = (await last.boundingBox())!;
    const nav = (await page.locator("nav[aria-label]").last().boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(nav.y + 1);
  }
});
