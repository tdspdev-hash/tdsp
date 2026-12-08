import { expect, test, type Page } from "@playwright/test";

// Profile photo. Runs against the local stand-in (tests-member/fake-supabase.mjs), NOT live Supabase: it checks what the app
// sends and shows, not RLS. One member per viewport project so the parallel projects never share a photo.
const FAKE = "http://127.0.0.1:54999";
const USER_BY_PROJECT: Record<string, string> = { phone: "tdspdev+kawaida@gmail.com", tablet: "tdspdev+hai@gmail.com", desktop: "tdspdev+premium@gmail.com" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function signIn(page: Page, email: string, lang = "sw") {
  await page.goto(`/${lang}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /sign in|log in|ingia/i }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const summaryImg = (page: Page) => page.getByRole("region", { name: /Muhtasari wa wasifu|profile summary/i }).locator("img");
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const storageLog = async (page: Page, as: string, method: string) =>
  ((await (await page.request.get(`${FAKE}/log`)).json()) as { method: string; table: string; as: string | null }[]).filter((l) => l.as === as && l.method === method && l.table.includes("member-avatars"));

test.describe.configure({ mode: "serial" });

test("photo: the wrong file type and an oversized file are refused before anything is sent", async ({ page }, info) => {
  const email = USER_BY_PROJECT[info.project.name];
  await signIn(page, email);
  await page.goto("/sw/member/profile");
  const input = page.getByTestId("avatar-input");
  const before = (await storageLog(page, email, "POST")).length;
  await input.setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByRole("status").filter({ hasText: "JPEG, PNG au WebP" })).toBeVisible();
  await input.setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(2 * 1024 * 1024 + 10) });
  await expect(page.getByRole("status").filter({ hasText: "MB 2" })).toBeVisible();
  expect((await storageLog(page, email, "POST")).length).toBe(before);
  await expect(summaryImg(page)).toHaveCount(0);
});

test("photo: upload shows in the summary, the header menu and (desktop) the sidebar; stored in the member's own folder", async ({ page }, info) => {
  const email = USER_BY_PROJECT[info.project.name];
  await signIn(page, email);
  await page.goto("/sw/member/profile");
  await expect(summaryImg(page)).toHaveCount(0);
  await page.getByTestId("avatar-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("status").filter({ hasText: "Picha yako ya wasifu imehifadhiwa." })).toBeVisible();
  await expect(summaryImg(page)).toHaveCount(1);
  await expect(page.locator("summary img")).toHaveCount(1); // header trigger
  await expect(summaryImg(page)).toHaveJSProperty("complete", true);
  expect(await summaryImg(page).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  if (info.project.name === "desktop") await expect(page.locator("aside img")).toHaveCount(1);
  const posts = await storageLog(page, email, "POST");
  expect(posts.some((l) => /\/object\/member-avatars\/[0-9a-f-]{36}\/avatar\.png$/.test(l.table))).toBe(true);
  const patch = ((await (await page.request.get(`${FAKE}/log`)).json()) as { method: string; table: string; as: string | null; keys?: string[] }[]).filter((l) => l.as === email && l.method === "PATCH" && l.table.startsWith("profiles") && l.keys?.includes("avatar_path"));
  expect(patch.length).toBeGreaterThan(0);
  await noOverflow(page);
  // stays after a reload
  await page.reload();
  await expect(summaryImg(page)).toHaveCount(1);
});

test("photo: another member does not get this member's photo", async ({ page }) => {
  await signIn(page, "notifmark@example.com");
  await page.goto("/sw/member/profile");
  await expect(summaryImg(page)).toHaveCount(0);
  await expect(page.locator("summary img")).toHaveCount(0);
});

test("photo: English labels, then remove returns to the initials", async ({ page }, info) => {
  const email = USER_BY_PROJECT[info.project.name];
  await signIn(page, email, "en");
  await page.goto("/en/member/profile");
  await expect(summaryImg(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Change profile photo" })).toBeVisible();
  await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your profile photo was removed." })).toBeVisible();
  await expect(summaryImg(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add profile photo" })).toBeVisible();
  expect((await storageLog(page, email, "DELETE")).length).toBeGreaterThan(0);
  await noOverflow(page);
});
