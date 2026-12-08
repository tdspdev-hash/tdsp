import { expect, test, type Page } from "@playwright/test";

// Role/entitlement matrix against the LOCAL stand-in (tests-member/fake-supabase.mjs), NOT live Supabase: this proves
// what the app asks for and shows, not Row Level Security (that is checked by supabase/verification/0008_0009_rbac_verify.sql).
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti)/);
}
const lockedLabels = (page: Page) => page.locator("#member-sidebar [data-locked=true]").evaluateAll((els) => els.map((e) => e.closest("a")?.getAttribute("href") ?? ""));

const CATEGORIES = ["kawaida", "hai", "premium"] as const;

for (const c of CATEGORIES) {
  test(`${c}: Jobs and every baseline page open; no unapproved benefit is unlocked`, async ({ page }) => {
    await signIn(page, `tdspdev+${c}@gmail.com`);
    for (const slug of ["dashboard", "profile", "membership", "service-requests", "notifications", "settings", "jobs", "jobs/saved", "jobs/applications"]) {
      await page.goto(`/sw/member/${slug}`);
      await expect(page, slug).toHaveURL(new RegExp(`/sw/member/${slug}$`));
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    }
    await page.goto("/sw/member/dashboard");
    const locked = await lockedLabels(page);
    // Markets and Documents have no approved entitlement for ANY category; Training does in the stand-in data.
    expect(locked.some((h) => h.endsWith("/member/markets"))).toBe(true);
    expect(locked.some((h) => h.endsWith("/member/documents"))).toBe(true);
    for (const open of ["dashboard", "profile", "membership", "service-requests", "notifications", "settings", "jobs", "training"]) {
      expect(locked.some((h) => h.endsWith(`/member/${open}`)), `${open} must not be locked`).toBe(false);
    }
  });
}

test("a member with no approved benefits still has Jobs and the baseline, and everything else stays locked", async ({ page }) => {
  await signIn(page, "member@example.com");
  await page.goto("/sw/member/jobs");
  await expect(page).toHaveURL(/\/member\/jobs$/);
  const locked = await lockedLabels(page);
  expect(locked.some((h) => h.endsWith("/member/jobs"))).toBe(false);
  for (const slug of ["markets", "training", "documents"]) expect(locked.some((h) => h.endsWith(`/member/${slug}`))).toBe(true);
});

for (const email of ["suspended@example.com", "expired@example.com", "pending@example.com", "rejected@example.com", "correction@example.com"]) {
  test(`direct URL: ${email.split("@")[0]} cannot open member pages, Jobs included`, async ({ page }) => {
    await signIn(page, email);
    for (const slug of ["dashboard", "jobs", "jobs/saved", "jobs/applications", "markets", "documents"]) {
      await page.goto(`/sw/member/${slug}`);
      await expect(page, slug).not.toHaveURL(/\/member\//);
    }
  });
}

test("signed out: member and Jobs URLs go to login", async ({ page }) => {
  for (const slug of ["dashboard", "jobs", "jobs/saved"]) {
    await page.goto(`/sw/member/${slug}`);
    await expect(page).toHaveURL(/\/sw\/login/);
  }
});
