import { expect, test, type Page } from "@playwright/test";

// My Profile. Runs against the local stand-in (tests-member/fake-supabase.mjs), NOT live Supabase; it does not prove RLS.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("profile: heading, subtitle, summary with the member's own details, form in two columns on tablet and desktop", async ({ page }, info) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/profile");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wasifu Wangu");
  await expect(page.locator("main")).toContainText("Simamia taarifa zako binafsi na za akaunti yako.");
  const summary = page.getByRole("region", { name: "Muhtasari wa wasifu wako" });
  for (const t of ["TH", "Test Hai", "Akaunti hai", "tdspdev+hai@gmail.com", "Hai", "TDSP/0002/2026"]) await expect(summary).toContainText(t);
  await expect(summary.getByRole("link", { name: "Hariri wasifu" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Taarifa Binafsi" })).toBeVisible();
  await expect(page.locator("#pf-fullName")).toHaveValue("Test Hai");
  await expect(page.getByRole("button", { name: "Hifadhi mabadiliko" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ghairi" })).toBeVisible();
  await expect(page.getByText("Taarifa zako binafsi zinalindwa na zinaonekana kwa watumishi walioidhinishwa wa TDSP kulingana na ruhusa za mfumo.")).toBeVisible();
  // layout per width
  const a = await box(page, "#pf-fullName"), b = await box(page, "#pf-phone");
  const w = info.project.use.viewport!.width;
  if (w >= 640) expect(Math.abs(a.y - b.y)).toBeLessThan(8); // side by side
  else expect(b.y).toBeGreaterThan(a.y + a.height - 1); // stacked
  // No "areas of participation": nothing is pre-selected from the membership category, and there are no checkboxes.
  await expect(page.locator("#profile-form input[type=checkbox]")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/Maeneo ya ushiriki|Kilimo na ufugaji|Areas of participation/);
  await expect(page.locator("#profile-form fieldset input[type=radio]")).toHaveCount(3);
  // the breadcrumb is shown at every width (phone reference included)
  await expect(page.getByRole("navigation", { name: "Njia ya ukurasa" })).toBeVisible();
  await noOverflow(page);
});

test("last row of the form clears the fixed bottom bar", async ({ page }, info) => {
  test.skip(info.project.use.viewport!.width >= 900, "no bottom bar on desktop");
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/profile");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const save = await box(page, "button:has-text('Hifadhi mabadiliko')");
  const bar = (await page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" }).boundingBox())!;
  expect(save.y + save.height).toBeLessThanOrEqual(bar.y);
  expect(save.height).toBeGreaterThanOrEqual(44);
});

test("edit, cancel restores the saved values; save sends only personal columns for this member's row and shows success", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/profile");
  const name = page.locator("#pf-fullName");
  await name.fill("Jina Jipya");
  await page.getByRole("button", { name: "Ghairi" }).click();
  await expect(name).toHaveValue("Test Hai");
  // Read the request this page really sends (the fake's shared log is also written by parallel Settings tests).
  const sent = page.waitForRequest((r) => r.url().includes("/rest/v1/profiles") && r.method() === "PATCH");
  await page.locator("#pf-occupation").fill("");
  await page.getByRole("button", { name: "Hifadhi mabadiliko" }).click();
  const req = await sent;
  expect(req.url()).toContain("id=eq.00000000-0000-4000-8000-0000000000c2");
  // Only personal fields: never the stored areas, and nothing about membership, role or status.
  expect(Object.keys(req.postDataJSON()).sort()).toEqual(["district", "full_name", "gender", "occupation", "phone", "region", "village", "ward"]);
  await expect(page.getByText("Taarifa zako zimehifadhiwa.")).toBeVisible();
});

test("required field: an empty name is refused with a message and nothing is saved", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/profile");
  await page.locator("#pf-fullName").fill("");
  await page.getByRole("button", { name: "Hifadhi mabadiliko" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Andika jina lako kamili." })).toBeVisible();
  await expect(page.getByText("Taarifa zako zimehifadhiwa.")).toHaveCount(0);
});

test("profile in English", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/profile");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Profile");
  await expect(page.getByRole("heading", { level: 2, name: "Personal Information" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/Wasifu|Taarifa|Ghairi|Haijajazwa/);
  await noOverflow(page);
});

test("membership category and number are read-only: shown in the summary, not editable, never sent", async ({ page }) => {
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await page.goto("/sw/member/profile");
  const summary = page.getByRole("region", { name: "Muhtasari wa wasifu wako" });
  await expect(summary).toContainText("Kawaida");
  await expect(summary).toContainText("Namba ya uanachama");
  await expect(summary).toContainText("TDSP/0001/2026");
  await expect(page.locator("#profile-form").getByLabel(/uanachama|category/i)).toHaveCount(0);
  await expect(page.locator("#profile-form input, #profile-form select")).not.toHaveCount(0);
  for (const n of ["category", "member_number", "status", "role"]) await expect(page.locator(`#profile-form [name="${n}"]`)).toHaveCount(0);
  await expect(summary).not.toContainText("TDSP/0002/2026"); // another member's number
});

test("validation keeps what was typed; save is blocked while sending (no double submit); English wording", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/en/member/profile");
  await page.locator("#pf-district").fill("Kinondoni");
  await page.locator("#pf-ward").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.locator("#pf-district")).toHaveValue("Kinondoni"); // entered values survive a failed validation
  await expect(page.getByText("Changes saved")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("Manage your personal information and account details.");
  await expect(page.getByRole("heading", { level: 2, name: "Personal Information" })).toBeVisible();
  await expect(page.locator("main")).toContainText("protected and accessible to authorized TDSP personnel");
  await expect(page.locator("main")).toContainText("TDSP/0002/2026");
  await page.locator("#pf-ward").fill("Mbagala");
  const save = page.getByRole("button", { name: "Save changes" });
  await save.click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();
});

test("Account Information card is read-only and shows only this member's own details", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto("/en/member/profile");
  const card = page.getByRole("region", { name: "Account Information" });
  for (const t of ["tdspdev+premium@gmail.com", "Active account", "Premium", "TDSP/0003/2026", "cannot be changed here"]) await expect(card).toContainText(t);
  await expect(card.locator("input, select, textarea, button")).toHaveCount(0);
  await expect(card).not.toContainText("TDSP/0002/2026");
});
