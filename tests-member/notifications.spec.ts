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
const counts = async (page: Page) => ({
  total: await page.getByTestId("count-total").innerText(),
  unread: await page.getByTestId("count-unread").innerText(),
  read: await page.getByTestId("count-read").innerText(),
});

test("a member opens their notifications: heading, counts and their own rows", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/notifications");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arifa Zangu");
  expect(await counts(page)).toEqual({ total: "3", unread: "2", read: "1" });
  await expect(page.locator("main")).toContainText("Jaribio la Hai: uanachama");
  await expect(page.locator("main")).toContainText("Uanachama"); // category label
  await expect(page.locator("main")).toContainText("Haijasomwa");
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

test("the views filter: all, unread and read, with the current one marked", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/notifications?view=unread");
  await expect(page.locator("ul[class*=notifs] > li")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Hazijasomwa" })).toHaveAttribute("aria-current", "page");
  await page.goto("/sw/member/notifications?view=read");
  await expect(page.locator("ul[class*=notifs] > li")).toHaveCount(1);
  await expect(page.locator("main")).toContainText("Jaribio la Hai: tangazo");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("ul[class*=notifs] > li")).toHaveCount(3);
});

test("no notifications: a genuine empty state, zero counts and no badge anywhere", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("main")).toContainText("Huna arifa kwa sasa");
  await expect(page.locator("main")).toContainText("Arifa mpya zitakapoingia, zitaonekana hapa.");
  expect(await counts(page)).toEqual({ total: "0", unread: "0", read: "0" });
  await expect(page.locator("ul[class*=notifs]")).toHaveCount(0);
  await expect(page.locator("[class*=bellDot], [class*=badge]")).toHaveCount(0);
});

test("a failed load shows an error with a retry button, never a blank page or a made-up count", async ({ page }) => {
  await signIn(page, "notiferr@example.com");
  await page.goto("/sw/member/notifications");
  await expect(page.getByRole("alert").filter({ hasText: "Hatukuweza kupakia arifa zako." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Jaribu tena" })).toBeVisible();
  await expect(page.getByTestId("count-unread")).toHaveCount(0);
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
  await expect(page.getByRole("heading", { level: 1, name: "Arifa Zangu" })).toBeVisible();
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

test("on a phone the menu button carries the unread count (the bell is hidden there)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  await signIn(page, "tdspdev+hai@gmail.com");
  await expect(page.locator("button[aria-controls=member-menu] [data-toggle-badge]")).toHaveText("2");
  await page.context().clearCookies();
  await signIn(page, "tdspdev+premium@gmail.com");
  await expect(page.locator("[data-toggle-badge]")).toHaveCount(0);
});

test("mark one as read: the count drops, a status message appears, and only the notification id is sent", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "mutates state; one run only");
  await signIn(page, "notifmark@example.com");
  await page.goto("/sw/member/notifications?view=unread");
  expect(await counts(page)).toEqual({ total: "2", unread: "2", read: "0" });
  await page.getByRole("button", { name: "Weka kama imesomwa" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Imewekwa kama imesomwa." })).toBeVisible();
  await expect(page.getByTestId("count-unread")).toHaveText("1");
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
  await page.getByRole("button", { name: "Weka zote kama zimesomwa" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Arifa zote zimewekwa kama zimesomwa." })).toBeVisible();
  await expect(page.getByTestId("count-unread")).toHaveText("0");
  await expect(page.getByTestId("count-read")).toHaveText("3");
  await expect(page.locator("[class*=bellDot]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Weka zote kama zimesomwa" })).toHaveCount(0);
});

test("long lists load in pages: 20 first, then the rest on request", async ({ page }) => {
  await signIn(page, "notifmany@example.com");
  await page.goto("/sw/member/notifications");
  await expect(page.locator("ul[class*=notifs] > li")).toHaveCount(20);
  await page.getByRole("link", { name: "Onyesha zaidi" }).click();
  await expect(page.locator("ul[class*=notifs] > li")).toHaveCount(25);
  await expect(page.getByRole("link", { name: "Onyesha zaidi" })).toHaveCount(0);
});

test("English: heading and labels are translated", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/notifications");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Notifications");
  await expect(page.locator("main")).toContainText("Mark all as read");
  await expect(page.getByRole("link", { name: "Unread" })).toBeVisible();
});

test("layout from 320px to 1440px: no horizontal overflow, content stays readable", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one sweep is enough");
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const width of [320, 360, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const lang of ["sw", "en"]) {
      await page.goto(`/${lang}/member/notifications`);
      await noOverflow(page);
      const clipped = await page.locator("#main h1, #main h2, #main strong, #main a, #main button, #main p").evaluateAll(
        (els) => els.filter((e) => (e as HTMLElement).offsetParent && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1).map((e) => e.textContent),
      );
      expect(clipped, `${lang} ${width}`).toEqual([]);
    }
  }
});
