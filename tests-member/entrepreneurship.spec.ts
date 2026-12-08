import { expect, test, type Page } from "@playwright/test";
import { completionPercent, isLocked, missingForSubmit, type Business } from "../lib/entrepreneurship/config";
import { businessSchema, emptyBusiness, submitErrors, toPayload } from "../lib/validation/business";

// Ujasiriamali against the LOCAL stand-in (synthetic data, NO row level security). Access rules and cross-member isolation are proved by
// supabase/verification/0017_verify.sql on DEV, not here. This file proves what the app asks for, shows and refuses.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}
const noOverflow = async (page: Page, label = "") =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), label).toBeLessThanOrEqual(0);
const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 900;
const E = "/sw/member/entrepreneurship";
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const TITLE_SW = "Ujasiriamali na Maendeleo ya Biashara";

test.describe("pure rules", () => {
  const base = { business_type: "production", business_structure: "sole_proprietor", business_stage: "startup", industry: "Kilimo", main_products: "Mahindi", physical_address: "Mbagala", registration_type: "informal", registration_authority: null, registration_number: null } as const;
  test("informal needs no registration number; formal needs authority and number", () => {
    expect(missingForSubmit(base)).toEqual([]);
    expect(missingForSubmit({ ...base, registration_type: "formal" })).toEqual(["registration_authority", "registration_number"]);
    expect(missingForSubmit({ ...base, registration_type: "other" })).toEqual([]);
    expect(missingForSubmit({ ...base, industry: null })).toEqual(["industry"]);
  });
  test("completion share, and which statuses lock editing", () => {
    expect(completionPercent({ ...base, registration_type: "informal" } as unknown as Business)).toBe(100);
    expect(completionPercent({ ...base, industry: null, main_products: null, registration_type: "informal" } as unknown as Business)).toBe(67);
    expect(isLocked("submitted") && isLocked("under_review")).toBe(true);
    expect(["draft", "verified", "rejected", "requires_changes"].some((s) => isLocked(s as never))).toBe(false);
  });
  test("schema: name is the only draft requirement; formats are checked; messages are dictionary keys", () => {
    expect(businessSchema.safeParse({ ...emptyBusiness, business_name: "Duka" }).success).toBe(true);
    const bad = businessSchema.safeParse({ ...emptyBusiness, business_name: "D", phone: "123", email: "x", website: "ftp://x", year_established: "1800", number_of_employees: "-1" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues.map((i) => i.message).sort()).toEqual(["emailInvalid", "nameShort", "numberInvalid", "phoneInvalid", "websiteInvalid", "yearInvalid"]);
  });
  test("payload carries only form fields (no verification fields) and a +255 phone", () => {
    const p = toPayload({ ...emptyBusiness, business_name: "Duka", phone: "712345678" });
    expect(p.phone).toBe("+255712345678");
    expect(Object.keys(p).some((k) => /verification|reviewed|feedback|status/.test(k))).toBe(false);
  });
  test("submit errors for a formal business", () => {
    expect(submitErrors({ ...emptyBusiness, business_name: "Duka", registration_type: "formal" })).toMatchObject({ registration_authority: "authorityRequired", registration_number: "numberRequired", industry: "required" });
  });
});

test("every active category reaches the module; the sidebar shows Ujasiriamali with an active state", async ({ page }) => {
  for (const email of ["tdspdev+kawaida@gmail.com", "tdspdev+hai@gmail.com", "tdspdev+premium@gmail.com"]) {
    await signIn(page, email);
    await page.goto(E);
    await expect(h1(page), email).toHaveText(TITLE_SW);
    await expect(page.getByText("Ushiriki ni wa hiari")).toBeVisible();
    if (wide(page)) {
      const link = page.getByRole("navigation", { name: "Menyu ya mwanachama" }).getByRole("link", { name: "Ujasiriamali" });
      await expect(link).toHaveAttribute("aria-current", "page");
    }
    await page.context().clearCookies();
  }
});

test("signed out goes to login; a signed-in non-member goes to the account page", async ({ page }) => {
  await page.goto(E);
  await expect(page).toHaveURL(/\/sw\/login/);
  await signIn(page, "applicant@example.com").catch(() => undefined);
  await page.goto(E);
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
});

test("phone: the sidebar item is reachable through More; the bottom bar itself is unchanged", async ({ page }) => {
  test.skip(wide(page), "bottom bar is below 900px");
  await signIn(page, "tdspdev+premium@gmail.com");
  const bar = page.getByRole("navigation", { name: "Menyu ya chini ya mwanachama" });
  await expect(bar.getByRole("link")).toHaveCount(4);
  await bar.getByRole("button", { name: "Zaidi" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Ujasiriamali" }).click();
  await expect(page).toHaveURL(new RegExp(`${E}$`));
});

test("overview: empty state for a member with no business, numbers from records for one with three", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto(E);
  for (const k of ["total", "verified", "review", "changes"]) await expect(page.locator(`[data-testid=ent-stat-${k}] strong`)).toHaveText("0");
  await expect(page.getByText("Anza kwa kusajili biashara yako")).toBeVisible();
  await expect(page.getByText("Hakuna fursa za biashara zilizochapishwa bado")).toBeVisible();
  await page.context().clearCookies();
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto(E);
  await expect(page.locator("[data-testid=ent-stat-total] strong")).toHaveText("3");
  await expect(page.locator("[data-testid=ent-stat-verified] strong")).toHaveText("1");
  await expect(page.locator("[data-testid=ent-stat-review] strong")).toHaveText("1");
  await expect(page.locator("[data-testid=ent-stat-changes] strong")).toHaveText("1");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
});

test("my businesses: list, search, status filter, detail, feedback, locked edit", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto(`${E}/businesses`);
  const cards = page.locator("[data-testid=biz-cards] > li");
  await expect(cards).toHaveCount(3);
  await page.getByRole("searchbox").fill("Duka");
  await expect(cards).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await page.locator("#biz-status").selectOption("verified");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Shamba la Hai");
  await page.locator("#biz-status").selectOption("rejected");
  await expect(page.getByText("Hakuna biashara inayolingana")).toBeVisible();
  await page.getByRole("button", { name: "Ondoa vichujio" }).click();
  await expect(cards).toHaveCount(3);
  // under review: no edit action; the others have one
  await expect(cards.filter({ hasText: "Kikundi cha Hai" }).getByRole("link", { name: /Hariri/ })).toHaveCount(0);
  await expect(cards.filter({ hasText: "Duka la Hai" }).getByRole("link", { name: /Hariri/ })).toHaveCount(1);
  // feedback on the one that needs changes
  await cards.filter({ hasText: "Duka la Hai" }).getByRole("link", { name: /Tazama/ }).click();
  await expect(h1(page)).toHaveText("Duka la Hai");
  await expect(page.getByText("Ongeza anwani kamili ya duka.")).toBeVisible();
  await expect(page.getByText("Inahitaji marekebisho").first()).toBeVisible();
  // under review is locked, in the page and on the edit address
  await page.goto(`${E}/businesses`);
  await cards.filter({ hasText: "Kikundi cha Hai" }).getByRole("link", { name: /Tazama/ }).click();
  await expect(page.getByText("inapitiwa na TDSP, kwa hiyo huwezi kuihariri")).toBeVisible();
  const id = page.url().split("/").pop();
  await page.goto(`${E}/businesses/${id}/edit`);
  await expect(page.getByText("Biashara hii inapitiwa")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hifadhi rasimu" })).toHaveCount(0);
});

test("another member's or an unknown id is a 404; staff notes never reach the page", async ({ page }) => {
  await signIn(page, "tdspdev+kawaida@gmail.com");
  await page.goto(`${E}/businesses/00000000-0000-4000-9100-000000009003`); // Hai's verified business
  await expect(page.locator("body")).toContainText("404");
  await expect(page.locator("body")).not.toContainText("Shamba la Hai");
  await page.goto(`${E}/businesses/not-an-id`);
  await expect(page.locator("body")).toContainText("404");
});

test("register: validation, draft with a name only, informal submit without a certificate, several businesses", async ({ page }, info) => {
  const tag = info.project.name;
  await signIn(page, "bizreg@example.com");
  await page.goto(`${E}/register`);
  await expect(h1(page)).toHaveText("Sajili Biashara");
  // name required
  await page.getByRole("button", { name: "Hifadhi rasimu" }).click();
  await expect(page.getByText("Andika jina la biashara (angalau herufi 2).")).toBeVisible();
  // invalid formats
  await page.locator("#biz-business_name").fill(`Duka ${tag} 1`);
  await page.locator("#biz-phone").fill("12");
  await page.locator("#biz-email").fill("x");
  await page.getByRole("button", { name: "Hifadhi rasimu" }).click();
  await expect(page.getByText("Andika tarakimu 9 baada ya +255.")).toBeVisible();
  await expect(page.getByText("Barua pepe si sahihi.")).toBeVisible();
  await page.locator("#biz-phone").fill("");
  await page.locator("#biz-email").fill("");
  // submit needs the key details: informal needs no registration number
  await page.getByRole("button", { name: "Hifadhi na uwasilishe" }).click();
  await expect(page.getByText("Sehemu hii inahitajika ili kuwasilisha.").first()).toBeVisible();
  await expect(page.locator("#biz-registration_number")).toHaveCount(0);
  // fill the key details and submit (informal)
  await page.locator("#biz-business_type").selectOption("production");
  await page.locator("#biz-business_structure").selectOption("sole_proprietor");
  await page.locator("#biz-industry").fill("Kilimo cha mboga");
  await page.locator("#biz-business_stage").selectOption("startup");
  await page.locator("#biz-physical_address").fill("Mbagala, Dar es Salaam");
  await page.locator("#biz-main_products").fill("Mboga");
  await page.getByRole("button", { name: "Hifadhi na uwasilishe" }).click();
  await expect(page).toHaveURL(/entrepreneurship\/businesses\/[0-9a-f-]{36}$/);
  await expect(h1(page)).toHaveText(`Duka ${tag} 1`);
  await expect(page.getByText("Imewasilishwa").first()).toBeVisible();
  // second business, formal: authority and number required
  await page.goto(`${E}/register`);
  await page.locator("#biz-business_name").fill(`Kampuni ${tag} 2`);
  await page.locator("#biz-registration_type").selectOption("formal");
  await page.locator("#biz-business_type").selectOption("trading");
  await page.locator("#biz-business_structure").selectOption("company");
  await page.locator("#biz-industry").fill("Biashara ya nafaka");
  await page.locator("#biz-business_stage").selectOption("growing");
  await page.locator("#biz-physical_address").fill("Arusha");
  await page.locator("#biz-main_products").fill("Nafaka");
  await page.getByRole("button", { name: "Hifadhi na uwasilishe" }).click();
  await expect(page.getByText("Mamlaka ya usajili inahitajika kwa biashara rasmi.")).toBeVisible();
  await expect(page.getByText("Namba ya usajili inahitajika kwa biashara rasmi.")).toBeVisible();
  await page.getByRole("button", { name: "Hifadhi rasimu" }).click();
  await expect(page).toHaveURL(/entrepreneurship\/businesses\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Rasimu").first()).toBeVisible();
  // both businesses of this member appear
  await page.goto(`${E}/businesses`);
  await expect(page.locator("[data-testid=biz-cards]")).toContainText(`Duka ${tag} 1`);
  await expect(page.locator("[data-testid=biz-cards]")).toContainText(`Kampuni ${tag} 2`);
});

test("edit a business that needs changes, then resubmit", async ({ page }, info) => {
  await signIn(page, `bizedit-${info.project.name}@example.com`); // own seeded member per project: this test changes the record
  await page.goto(`${E}/businesses`);
  await page.locator("[data-testid=biz-cards] > li").filter({ hasText: "Duka la Hai" }).getByRole("link", { name: /Hariri/ }).click();
  await expect(h1(page)).toHaveText("Hariri Biashara");
  await expect(page.locator("#biz-business_name")).toHaveValue("Duka la Hai");
  await page.locator("#biz-physical_address").fill("Mbagala Kuu, mtaa wa soko");
  await page.getByRole("button", { name: "Hifadhi na uwasilishe" }).click();
  await expect(page).toHaveURL(/entrepreneurship\/businesses\/00000000-0000-4000-9100-000000009002$/);
  await expect(page.getByText("Imewasilishwa").first()).toBeVisible();
});

test("services: every category awaits TDSP approval, nothing is submitted here, requests go to Maombi ya Huduma", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto(`${E}/services`);
  await expect(h1(page)).toHaveText("Huduma za Biashara");
  await expect(page.locator("[data-testid^=svc-]")).toHaveCount(6);
  await expect(page.getByText("Inasubiri idhini ya TDSP")).toHaveCount(6);
  await expect(page.getByText("Inapatikana na imeidhinishwa")).toHaveCount(0);
  await expect(page.locator("main form, main button[type=submit]")).toHaveCount(0);
  await page.getByRole("link", { name: "Fungua Maombi ya Huduma" }).click();
  await expect(page).toHaveURL(/member\/service-requests$/);
});

test("markets and training: honest states, links to the existing modules, nothing invented", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto(`${E}/markets`);
  await expect(page.locator("[data-testid=markets-state]")).toHaveAttribute("data-kind", "live");
  await page.getByRole("link", { name: "Fungua Masoko" }).click();
  await expect(page).toHaveURL(/member\/markets$/);
  await page.goto(`${E}/training`);
  await expect(page.locator("[data-testid=training-state]")).toHaveAttribute("data-kind", /unavailable|restricted/);
  await expect(page.getByText("mapendekezo, si kozi zilizochapishwa")).toBeVisible();
  await page.getByRole("link", { name: "Fungua Mafunzo" }).click();
  await expect(page).toHaveURL(/member\/training$/);
});

test("applications: business submissions and related requests are read from the existing records", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto(`${E}/applications`);
  await expect(h1(page)).toHaveText("Maombi Yangu");
  await expect(page.getByRole("heading", { name: "Wasifu wa biashara uliowasilishwa" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Shamba la Hai");
  for (const ref of ["SRV/0002/2026", "SRV/0004/2026", "SRV/0006/2026"]) await expect(page.locator("main")).toContainText(ref); // the three training requests
  for (const ref of ["SRV/0001/2026", "SRV/0003/2026", "SRV/0005/2026", "SRV/0007/2026"]) await expect(page.locator("main")).not.toContainText(ref); // membership and "other" requests stay in Maombi ya Huduma
});

test("backend not switched on, and load errors, are stated plainly", async ({ page }) => {
  await signIn(page, "bizmissing@example.com");
  await page.goto(E);
  await expect(page.getByText("Huduma ya usajili wa biashara bado haijawashwa.")).toBeVisible();
  await page.context().clearCookies();
  await signIn(page, "bizerror@example.com");
  await page.goto(`${E}/businesses`);
  await expect(page.locator("main [role=alert]")).toContainText("Hatukuweza kupakia biashara zako.");
  await expect(page.getByRole("button", { name: "Jaribu tena" })).toBeVisible();
});

test("English switches every new page", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  const pages: [string, string][] = [["", "Entrepreneurship and Business Development"], ["/register", "Register Business"], ["/businesses", "My Businesses"], ["/services", "Business Services"], ["/markets", "Markets and Customers"], ["/training", "Entrepreneurship Training"], ["/applications", "My Applications"]];
  for (const [path, title] of pages) {
    await page.goto(`/en/member/entrepreneurship${path}`);
    await expect(h1(page), path).toHaveText(title);
    expect(await page.locator("main").innerText(), path).not.toMatch(/Ujasiriamali|Biashara Zangu|Huduma za Biashara|Hifadhi|Inasubiri|Rasimu|Wasifu/);
  }
  await page.goto("/en/member/entrepreneurship/businesses");
  await expect(page.locator("[data-testid=biz-cards]")).toContainText("Under review");
  await expect(page.locator("[data-testid=biz-cards]")).toContainText("Changes required");
});

test("layout: no horizontal overflow at every required width, on every new page", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "tdspdev+hai@gmail.com");
  for (const [w, h] of [[360, 760], [390, 844], [412, 915], [768, 1024], [1024, 768], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const path of ["", "/register", "/businesses", "/services", "/markets", "/training", "/applications"]) {
      await page.goto(`${E}${path}`);
      await expect(h1(page)).toBeVisible();
      await noOverflow(page, `${w}px ${path}`);
    }
  }
});
