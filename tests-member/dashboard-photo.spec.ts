import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpA8AAAAABJRU5ErkJggg==", "base64");

async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.waitForLoadState("networkidle");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Password-123");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(akaunti|member|staff)/);
}

// One shared stand-in server: each project uses its own accounts so uploads do not collide.
const AGENT: Record<string, string> = { phone: "agent1@example.com", tablet: "agent2@example.com", desktop: "agent3@example.com" };

async function addAndRemove(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const card = page.getByRole("region", { name: "Picha ya wasifu" });
  const remove = card.getByRole("button", { name: "Ondoa picha" });
  if (await remove.count()) await remove.click(); // left over from a repeated run
  await expect(page.locator("summary img")).toHaveCount(0);
  await card.getByTestId("avatar-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(card.getByRole("status").filter({ hasText: "imehifadhiwa" })).toBeVisible();
  await expect(card.locator("img")).toHaveCount(1);
  await expect(page.locator("summary img")).toHaveCount(1); // header
  await expect(page.locator("aside img")).toHaveCount(1); // sidebar
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await remove.click();
  await expect(page.locator("summary img")).toHaveCount(0);
}

test("an agent adds and removes their own photo", async ({ page }, info) => {
  await signIn(page, AGENT[info.project.name]);
  await addAndRemove(page, "/sw/agent/profile");
});

test("staff add and remove their own photo in settings", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one shared staff account");
  await signIn(page, "staff@example.com");
  await addAndRemove(page, "/sw/staff/settings");
});

const OWNER: Record<string, string> = { phone: "reqsubmit@example.com", tablet: "notifmark@example.com", desktop: "notifall@example.com" };
const upload = async (page: Page) => {
  await page.getByTestId("avatar-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("status").filter({ hasText: "imehifadhiwa" })).toBeVisible();
};

test("a member's photo follows them across their pages and never appears on another account", async ({ page }, info) => {
  await signIn(page, OWNER[info.project.name]);
  await page.goto("/sw/member/profile");
  await page.waitForLoadState("networkidle");
  await upload(page);
  for (const path of ["/sw/member/dashboard", "/sw/member/settings", "/en/member/membership"]) {
    await page.goto(path);
    await expect(page.locator("summary img"), path).toHaveCount(1);
  }
  await page.goto("/sw/member/settings");
  await expect(page.locator("main img[src*='member-avatars']")).toHaveCount(1);

  await page.context().clearCookies();
  await signIn(page, "member@example.com");
  await page.goto("/sw/member/dashboard");
  await expect(page.locator("summary img, aside img")).toHaveCount(0);

  await page.context().clearCookies();
  await signIn(page, OWNER[info.project.name]);
  await page.goto("/sw/member/profile");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Ondoa picha" }).click();
  await expect(page.locator("summary img")).toHaveCount(0);
});

test("in the assisted view the agent keeps their own photo", async ({ page }, info) => {
  await signIn(page, AGENT[info.project.name]);
  await page.goto("/sw/agent/profile");
  await page.waitForLoadState("networkidle");
  await upload(page);
  await page.goto("/sw/agent/dashboard");
  const href = await page.locator("main a[href*='/agent/people/']").first().getAttribute("href");
  await page.goto(href!);
  const agentId = `00000000-0000-4000-8000-0000000a000${["phone", "tablet", "desktop"].indexOf(info.project.name) + 1}`;
  await expect(page.getByRole("note")).toBeVisible();
  for (const img of ["summary img", "aside img"]) await expect(page.locator(img)).toHaveAttribute("src", new RegExp(`member-avatars/${agentId}/`));
  await page.goto("/sw/agent/profile");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Ondoa picha" }).click();
  await expect(page.locator("summary img")).toHaveCount(0);
});
