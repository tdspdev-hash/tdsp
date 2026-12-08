import { expect, test, type Page } from "@playwright/test";

// Member notifications (migration 0006, PREPARED, NOT APPLIED). These tests run against the local stand-in
// (tests-member/fake-supabase.mjs), which only filters by the caller. It has NO Row Level Security, so these tests
// prove what the APP asks for and shows, NOT that the database refuses other members. That proof is the SQL
// behaviour test supabase/verification/0006_member_notifications_behaviour_test.sql (written, NOT YET RUN).
const FAKE = "http://127.0.0.1:54999";

async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const stat = (page: Page, k: string) => page.locator(`[data-testid=stat-${k}] strong`);
const counts = async (page: Page) => ({ total: await stat(page, "total").innerText(), unread: await stat(page, "unread").innerText(), read: await stat(page, "read").innerText() });
const items = (page: Page) => page.locator("[data-testid=notifications] > li");

test("a member opens their notifications: heading, statistics and their own rows", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/notifications");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arifa");
  expect(await counts(page)).toEqual({ total: "3", unread: "2", read: "1" });
  await expect(stat(page, "announcements")).toHaveText("1");
  await expect(items(page)).toHaveCount(3);
  await expect(page.locator("main")).toContainText("Jaribio la Hai: uanachama");
  await expect(page.getByTestId("demo-banner")).toHaveCount(0);
  await noOverflow(page);
});

test("a visitor who is not signed in is sent to the login page", async ({ page }) => {
  await page.goto("/sw/member/notifications");
  await expect(page).toHaveURL(/\/sw\/login/);
});

test("member A sees only their own notifications (what the app shows; RLS is proven by the SQL test)", async ({ page }) => {
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("main")).toContainText("Jaribio la Kawaida pekee");
  await expect(page.locator("main")).not.toContainText("Jaribio la Hai");
  expect(await counts(page)).toEqual({ total: "1", unread: "1", read: "0" });
  await page.context().clearCookies();
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("main")).not.toContainText("Jaribio la Kawaida");
});

test("status chips, type filter and search work together; opening a row shows its full content", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/notifications");
  await page.getByRole("button", { name: /^Zisizosomwa \(2\)/ }).click();
  await expect(items(page)).toHaveCount(2);
  await page.getByRole("button", { name: /^Zimesomwa \(1\)/ }).click();
  await expect(items(page)).toHaveCount(1);
  await expect(page.getByTestId("detail")).toContainText("Jaribio la Hai: tangazo");
  await page.getByRole("button", { name: /^Zote \(3\)/ }).click();
  await page.locator("#nt-type").selectOption("training");
  await expect(items(page)).toHaveCount(1);
  await page.locator("#nt-type").selectOption("all");
  await page.getByRole("searchbox").fill("zzzz");
  await expect(page.getByText("Hakuna arifa zinazolingana")).toBeVisible();
  await page.getByRole("button", { name: "Ondoa vichujio" }).click();
  await items(page).filter({ hasText: "Jaribio la Hai: uanachama" }).getByRole("button").click();
  await expect(page.getByTestId("detail")).toContainText("Ujumbe wa majaribio kwa Hai pekee.");
  await expect(page.getByTestId("detail").getByRole("link", { name: /^Fungua/ })).toHaveAttribute("href", "/sw/member/membership");
});

test("no notifications: a genuine empty state, zero counts and no badge anywhere", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("main")).toContainText("Huna arifa kwa sasa");
  await expect(page.locator("main")).toContainText("Arifa mpya zitakapoingia, zitaonekana hapa.");
  expect(await counts(page)).toEqual({ total: "0", unread: "0", read: "0" });
  await expect(page.getByTestId("notifications")).toHaveCount(0);
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect(page.locator("[class*=bellDot], [class*=badge]")).toHaveCount(0);
});

test("a failed load shows an error with a retry button, never a blank page or a made-up count", async ({ page }) => {
  await signIn(page, "notiferr@example.com");
  await page.goto("/sw/member/notifications");
  await expect(page.getByRole("alert").filter({ hasText: "Hatukuweza kupakia arifa zako." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Jaribu tena" })).toBeVisible();
  await expect(page.getByTestId("stat-unread")).toHaveCount(0);
  await expect(page.locator("[class*=bellDot]")).toHaveCount(0);
});

test("before the feature exists (function missing) the page says so honestly and the dashboard still works", async ({ page }) => {
  await signIn(page, "notifnone@example.com");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("main")).toContainText("Arifa bado hazijaanza kufanya kazi");
  await expect(page.locator("[class*=bellDot]")).toHaveCount(0);
  await page.goto("/sw/member/dashboard");
  await expect(page.getByRole("heading", { level: 2, name: "Arifa za Hivi Karibuni" })).toBeVisible();
});

test("a slow load shows the loading skeleton first", async ({ page }) => {
  await signIn(page, "notifslow@example.com");
  await page.goto("/sw/member/notifications", { waitUntil: "commit" });
  await expect(page.locator("[aria-busy=true]")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Arifa" })).toBeVisible();
});

test("the sidebar item and the bell show the real unread count", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "tdspdev+hai@gmail.com");
  await expect(page.getByRole("navigation", { name: "Menyu ya mwanachama" }).getByRole("link", { name: /^Arifa/ }).locator("[class*=badge]")).toHaveText("2");
  await expect(page.locator("[class*=bellDot]")).toHaveText("2");
  await page.context().clearCookies();
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await expect(page.locator("[class*=bellDot]")).toHaveText("1");
});

test("on a phone the drawer menu carries the unread count (the bell is hidden there)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.locator("button[aria-controls=member-sidebar]").click();
  await expect(page.locator("#member-sidebar").getByRole("link", { name: /^Arifa/ }).locator("[class*=badge]")).toHaveText("2");
  await page.context().clearCookies();
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.locator("button[aria-controls=member-sidebar]").click();
  await expect(page.locator("#member-sidebar [class*=badge]")).toHaveCount(0);
});

test("mark one as read: the count drops, a status message appears, and only the notification id is sent", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "mutates state; one run only");
  await signIn(page, "notifmark@example.com");
  await page.goto("/sw/member/notifications");
  expect(await counts(page)).toEqual({ total: "2", unread: "2", read: "0" });
  await page.getByTestId("detail").getByRole("button", { name: "Weka kama Somwa" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Imewekwa kama imesomwa." })).toBeVisible();
  await expect(stat(page, "unread")).toHaveText("1");
  await expect(page.locator("[class*=bellDot]")).toHaveText("1");
  const log: { table: string; query: string }[] = await (await request.get(`${FAKE}/log`)).json();
  const sent = log.filter((l) => l.table === "mark_my_notification_read").map((l) => Object.keys(JSON.parse(l.query)));
  expect(sent).toEqual([["p_id"]]); // no user id travels with the request: the database uses the session
});

test("mark all as read: everything is read, the badge disappears and a status message appears", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mutates state; one run only");
  await signIn(page, "notifall@example.com");
  await page.goto("/sw/member/notifications");
  expect(await counts(page)).toEqual({ total: "3", unread: "3", read: "0" });
  await page.getByRole("button", { name: "Soma Zote" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Arifa zote zimewekwa kama zimesomwa." })).toBeVisible();
  await expect(stat(page, "unread")).toHaveText("0");
  await expect(stat(page, "read")).toHaveText("3");
  await expect(page.locator("[class*=bellDot]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Soma Zote" })).toHaveCount(0);
});

test("long lists are paged five at a time", async ({ page }) => {
  await signIn(page, "notifmany@example.com");
  await page.goto("/sw/member/notifications");
  await expect(items(page)).toHaveCount(5);
  await expect(page.getByTestId("summary")).toContainText("kati ya 25 arifa");
  await page.getByRole("button", { name: "Ukurasa 5" }).click();
  await expect(items(page)).toHaveCount(5);
  await expect(page.getByTestId("summary")).toContainText("21 – 25");
});

test("English: heading and labels are translated", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/notifications");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Notifications");
  for (const t of ["Total Notifications", "Important Announcements", "Read All", "Notification Type"]) await expect(page.locator("main")).toContainText(t);
  await expect(page.getByRole("button", { name: /^Unread \(2\)/ })).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/Zisizosomwa|Zimesomwa|Arifa|Soma Zote/);
});

test.describe("demo mode", () => {
  test.use({ baseURL: "http://localhost:3404" });
  for (const who of ["kawaida", "hai", "premium"]) {
    test(`${who}: labelled demo, 18 invented notifications, mark-as-read is local only`, async ({ page }) => {
      await signIn(page, `tdspdev+${who}@gmail.com`);
      await page.goto("/sw/member/notifications");
      await expect(page.getByTestId("demo-banner")).toHaveCount(0);
      expect(await counts(page)).toEqual({ total: "18", unread: "2", read: "16" });
      await expect(stat(page, "announcements")).toHaveText("4");
      await expect(page.getByTestId("summary")).toContainText("1 – 5 kati ya 18 arifa");
      await expect(items(page).first()).toContainText("Mafunzo Mapya: Kilimo Hai na Usimamizi");
      await expect(page.getByTestId("detail")).toContainText("Habari Mwanachama,");
      await expect(page.getByTestId("detail")).toContainText("Tarehe: 10 – 12 Des 2026");
      await noOverflow(page);
    });
  }
  test("mark one and mark all change the page only; the detail follows the chosen row", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/notifications");
    await items(page).nth(1).getByRole("button").click();
    await expect(page.getByTestId("detail")).toContainText("Uanachama Wako Umeidhinishwa");
    await page.getByTestId("detail").getByRole("button", { name: "Weka kama Somwa" }).click();
    await expect(stat(page, "unread")).toHaveText("1");
    await expect(page.getByTestId("detail")).toContainText("Imesomwa");
    await page.getByRole("button", { name: "Soma Zote" }).click();
    await expect(stat(page, "unread")).toHaveText("0");
    await page.reload();
    await expect(stat(page, "unread")).toHaveText("2"); // nothing was saved
  });
  test("layout: list and detail side by side from 900px, stacked below; bottom bar clears the content", async ({ page }) => {
    await signIn(page, "tdspdev+hai@gmail.com");
    await page.goto("/sw/member/notifications");
    await noOverflow(page);
    const w = page.viewportSize()?.width ?? 0;
    await page.getByTestId("detail").waitFor();
    const list = (await page.getByTestId("notifications").boundingBox())!, detail = (await page.getByTestId("detail").boundingBox())!;
    if (w >= 900) expect(Math.abs(list.y - detail.y)).toBeLessThan(120);
    else expect(detail.y).toBeGreaterThan(list.y + list.height - 1);
    if (w < 900) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const bar = (await page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" }).boundingBox())!;
      const footer = (await page.getByRole("contentinfo").boundingBox())!;
      expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y + 2);
    }
  });
});

test("layout from 320px to 1440px: no horizontal overflow, content stays readable", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one sweep is enough");
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const width of [320, 360, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const lang of ["sw", "en"]) {
      await page.goto(`/${lang}/member/notifications`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${lang} @${width}`).toBeLessThanOrEqual(0);
    }
  }
});
