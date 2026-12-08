import { expect, test, type Page } from "@playwright/test";

// Mipangilio. Local stand-in (tests-member/fake-supabase.mjs), NOT live Supabase: it shows what the app asks for and shows,
// it does not prove Row Level Security. Profile and password use the same secure flows as My Profile and the reset page.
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
const tab = (page: Page, name: string) => page.getByRole("list", { name: /Sehemu za mipangilio|Settings sections/ }).getByRole("button", { name, exact: true });

test("heading, five tabs, the member's own details and a read-only email", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mipangilio");
  const w = page.viewportSize()?.width ?? 0;
  const names = w >= 900 ? ["Akaunti & Wasifu", "Usalama", "Arifa", "Lugha", "Mapendeleo"] : ["Akaunti", "Usalama", "Arifa", "Lugha", "Mapendeleo"];
  for (const n of names) await expect(tab(page, n)).toBeVisible();
  await expect(page.locator("#st-fullName")).toHaveValue("Test Hai");
  await expect(page.locator("#st-email")).toHaveAttribute("readonly", "");
  await expect(page.locator("#st-email")).toHaveValue("tdspdev+hai@gmail.com");
  await noOverflow(page);
});

test("isolation: each member sees only their own details", async ({ page }) => {
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await page.goto("/sw/member/settings");
  await expect(page.locator("#st-fullName")).not.toHaveValue("Test Hai");
  await expect(page.locator("#st-email")).toHaveValue("tdspdev+kawaida@gmail.com");
});

test("profile: discard restores, save sends only this member's row and reports success only afterwards", async ({ page, request }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  const name = page.locator("#st-fullName");
  await name.fill("Jina Jipya");
  await page.getByRole("button", { name: "Futa Mabadiliko" }).or(page.getByRole("button", { name: "Hifadhi Mabadiliko" })).first(); // both exist on desktop
  const w = page.viewportSize()?.width ?? 0;
  if (w >= 900) { await page.getByRole("button", { name: "Futa Mabadiliko" }).click(); await expect(name).toHaveValue("Test Hai"); }
  await page.locator("#st-occupation").fill("Mkulima");
  await expect(page.getByText("Taarifa zako zimehifadhiwa.")).toHaveCount(0);
  await page.getByRole("button", { name: "Hifadhi Mabadiliko" }).click();
  await expect(page.getByText("Taarifa zako zimehifadhiwa.")).toBeVisible();
  const log = (await (await request.get(`${FAKE}/log`)).json()) as { table: string; method: string; query?: string; as?: string | null }[];
  // The log is shared by every test running at once, so only this member's own requests are read.
  const writes = log.filter((l) => l.table === "profiles" && l.method === "PATCH" && l.as === "tdspdev+hai@gmail.com");
  expect(writes.length).toBeGreaterThan(0);
  for (const x of writes) expect(x.query ?? "").toContain("id=eq.00000000-0000-4000-8000-0000000000c2");
});

test("profile validation: an empty name is refused with a message and nothing is saved", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  await page.waitForLoadState("networkidle"); // the form must be hydrated before it is submitted
  await page.locator("#st-fullName").fill("");
  await page.getByRole("button", { name: "Hifadhi Mabadiliko" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Andika jina lako kamili." })).toBeVisible();
  await expect(page.getByText("Taarifa zako zimehifadhiwa.")).toHaveCount(0);
});

test("the photo is changed on My Profile: Settings shows it and links there, with no second upload control", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await page.getByRole("link", { name: "Pakia Picha" }).click();
  await expect(page).toHaveURL(/\/sw\/member\/profile$/);
});

test("password: mismatch and short passwords are refused; a valid change succeeds and the fields are cleared", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  await tab(page, "Usalama").click();
  await expect(page.locator("#st-password")).toBeVisible();
  await page.locator("#st-password").fill("short");
  await page.locator("#st-confirmPassword").fill("short");
  await page.getByRole("button", { name: "Badilisha Nywila" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "angalau herufi 8" })).toBeVisible();
  await page.locator("#st-password").fill("synthetic-new-pass-1");
  await page.locator("#st-confirmPassword").fill("synthetic-other-pass-1");
  await page.getByRole("button", { name: "Badilisha Nywila" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Manenosiri hayalingani." })).toBeVisible();
  await page.locator("#st-confirmPassword").fill("synthetic-new-pass-1");
  await page.getByRole("button", { name: "Badilisha Nywila" }).click();
  await expect(page.getByText("Nenosiri lako limebadilishwa.")).toBeVisible();
  await expect(page.locator("#st-password")).toHaveValue("");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + document.cookie)).not.toContain("synthetic-new-pass-1");
  await page.getByRole("button", { name: "Onyesha nenosiri" }).or(page.getByRole("button", { name: /nenosiri/i })).first();
});

test("language: the English choice switches the whole portal and is remembered; Kiswahili stays the default", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  await tab(page, "Lugha").click();
  await expect(page.getByRole("link", { name: /Kiswahili/ }).last()).toHaveAttribute("aria-current", "true");
  await page.locator("#st-language").getByRole("link", { name: /English/ }).click();
  await expect(page).toHaveURL(/\/en\/member\/settings/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  expect((await page.context().cookies()).some((c) => /lang|locale/i.test(c.name) && c.value === "en")).toBe(true);
  await page.goto("/en/member/dashboard");
  await expect(page.locator("main")).not.toContainText("Dashibodi");
});

test("notification preferences and account deletion never pretend: locked switches, no save, no deletion", async ({ page, request }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  await tab(page, "Arifa").click();
  const sw = page.locator("#st-notifications [role=switch]");
  await expect(sw).toHaveCount(3);
  for (let i = 0; i < 3; i++) { await expect(sw.nth(i)).toHaveAttribute("aria-checked", "false"); await expect(sw.nth(i)).toHaveAttribute("aria-disabled", "true"); }
  await expect(page.locator("#st-notifications")).toContainText("bado hayajawashwa");
  await expect(page.locator("#st-notifications").getByRole("button", { name: /Hifadhi/ })).toHaveCount(0);
  const w = page.viewportSize()?.width ?? 0;
  if (w < 900) await page.getByRole("button", { name: /Usimamizi wa Akaunti/ }).click();
  await page.getByRole("button", { name: "Futa Akaunti" }).click();
  await expect(page.getByRole("status").filter({ hasText: "hakuna kilichofutwa" })).toBeVisible();
  const log = (await (await request.get(`${FAKE}/log`)).json()) as { method: string; table: string; as?: string | null }[];
  expect(log.filter((l) => l.method === "DELETE" && l.as === "tdspdev+hai@gmail.com" && !l.table.startsWith("/storage/"))).toEqual([]); // storage deletes are photo tests
});

test("phone: one card at a time with a row for every other section; desktop: every card on the page", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/settings");
  const w = page.viewportSize()?.width ?? 0;
  if (w >= 900) {
    for (const id of ["account", "security", "language", "notifications", "preferences", "delete"]) await expect(page.locator(`#st-${id}`)).toBeVisible();
    await expect(page.locator("ul[class*=rows]")).toBeHidden();
  } else {
    await expect(page.locator("#st-account")).toBeVisible();
    await expect(page.locator("#st-security")).toBeHidden();
    await expect(page.locator("ul[class*=rows] > li")).toHaveCount(5);
    await page.getByRole("button", { name: /Lugha ya Mfumo/ }).click();
    await expect(page.locator("#st-language")).toBeVisible();
    await expect(page.locator("#st-account")).toBeHidden();
    await expect(page.locator("ul[class*=rows] > li")).toHaveCount(5);
    await page.waitForTimeout(700); // let the smooth scroll to the chosen card finish
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    const bar = (await page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" }).boundingBox())!;
    const footer = (await page.getByRole("contentinfo").boundingBox())!;
    expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y + 2);
  }
  await noOverflow(page);
});

test("English is fully translated", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/settings");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  expect(await page.locator("main").innerText()).not.toMatch(/Mipangilio|Akaunti|Usalama|Lugha|Arifa|Hifadhi|Nywila|Mapendeleo|Futa/);
  await noOverflow(page);
});
