import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Staff screens against the LOCAL stand-in (tests-member/fake-supabase.mjs): this proves what the app asks for and
// shows. It does not prove Row Level Security or the real SQL (those are checked on DEV by rolled-back SQL scripts).
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti|staff)/);
}
const rowOf = (page: Page, text: string) => page.locator("li, tr").filter({ hasText: text }).filter({ visible: true }).first();
// Each viewport project has its own rows (one fake server, state is shared): phone 1, tablet 2, desktop 3.
const n = (info: TestInfo) => ({ phone: 1, tablet: 2, desktop: 3 })[info.project.name as "phone"];
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

test("a member and a visitor never see the staff area", async ({ page }) => {
  await page.goto("/sw/staff/dashboard");
  await expect(page).toHaveURL(/\/sw\/staff\/login$/); // visitor: sent to the staff sign-in link, not the member login
  await signIn(page, "member@example.com");
  const res = await page.goto("/sw/staff/dashboard");
  expect(res?.status()).toBe(404); // a member without staff power: plain 404, not advertised
  expect((await page.goto("/sw/staff/membership"))?.status()).toBe(404);
});

test("staff: fourteen sections in the agreed order, each a real page with a title; unknown address is a 404", async ({ page }) => {
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff");
  await expect(page).toHaveURL(/\/sw\/staff\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Habari za (asubuhi|mchana|jioni), Mfanyakazi Wa Majaribio$/); // the dashboard greets the signed-in person by name
  await expect(page.locator("#member-sidebar")).not.toContainText("Mwanachama"); // staff are not labelled as members
  const names = await page.locator("#member-sidebar nav a").allTextContents(); // the drawer is closed on phone and tablet
  expect(names.map((x) => x.trim())).toEqual(["Muhtasari", "Uanachama", "Wakulima na Vikundi", "Mawakala", "Malipo na Risiti", "Uchangiaji", "Maombi ya Huduma", "Nyaraka", "Matangazo ya Soko", "Watoa Huduma", "Wafanyakazi na Ruhusa", "Ripoti", "Kumbukumbu za Ukaguzi", "Mipangilio"]);
  for (const slug of ["membership", "payments", "farmers", "requests", "documents", "listings", "providers", "funding", "staff", "agents", "reports", "audit", "settings"]) {
    await page.goto(`/sw/staff/${slug}`);
    await expect(page.getByRole("heading", { level: 1 }), slug).toBeVisible();
    expect(await noOverflow(page), slug).toBe(true);
  }
  expect((await page.goto("/sw/staff/nonsense"))?.status()).toBe(404);
  expect((await page.goto("/sw/staff/monitoring"))?.status()).toBe(404); // the Monitoring page was removed (not needed)
});

test("payments shows the totals from the database, where members pay (or that nothing is set) and the real steps", async ({ page }) => {
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/payments");
  await expect(page.getByRole("heading", { name: "Mahali wanapolipa wanachama" })).toBeVisible();
  await expect(page.getByText(/Hakuna taarifa za malipo zilizowekwa/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Jinsi malipo yanavyokaguliwa" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Malipo ya uanachama" })).toBeVisible();
  await expect(page.getByText("Yanayosubiri kukaguliwa").first()).toBeVisible(); // totals are summed from what the database returned
  expect(await noOverflow(page)).toBe(true);
});

test("service requests: a status change is reported only after the database accepts it", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/requests");
  await rowOf(page, `SRV/90${k}0/2026`).getByRole("button", { name: "Fungua" }).click();
  const status = page.locator("select:visible").filter({ has: page.locator('option[value="in_progress"]') }).last();
  await status.selectOption("completed");
  await page.getByRole("button", { name: "Hifadhi" }).filter({ visible: true }).click();
  await expect(page.getByText("Imehifadhiwa.", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("reports run only when asked and offer a CSV; audit and staff lists are admin-only", async ({ page }) => {
  await signIn(page, "staff@example.com");
  await page.goto("/en/staff/reports");
  await expect(page.getByRole("link", { name: "Download CSV" })).toHaveCount(0);
  await page.goto("/en/staff/reports?from=2026-11-01&to=2026-11-30");
  await expect(page.getByText("Membership applications received")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download CSV" })).toHaveAttribute("href", /^data:text\/csv/);
  await page.goto("/en/staff/reports?from=2026-12-01&to=2026-11-01");
  await expect(page.locator("main").getByRole("alert")).toContainText("not valid");
  await page.goto("/en/staff/audit");
  await expect(rowOf(page, "membership.approved")).toBeVisible();
  // Audit also carries what Monitoring used to show: counts waiting for staff and the system status.
  const now = page.locator('section[aria-labelledby="au-now"]');
  await expect(now).toContainText("Registrations waiting");
  await expect(now).toContainText("Admin actions (7 days)");
  await expect(now.getByRole("link", { name: /Registrations waiting/ })).toHaveAttribute("href", /\/en\/staff\/membership$/);
  await expect(page.getByRole("heading", { name: "System status" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Activity log" })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.goto("/en/staff/settings");
  await expect(page.locator("main")).not.toContainText(/fake-service-role|sb_secret|127\.0\.0\.1/); // configuration status only
});

test("applications only: the members list and the overview are refused, not faked", async ({ page }, info) => {
  await signIn(page, "staffapps@example.com");
  await page.goto("/sw/staff/membership");
  await expect(rowOf(page, `APP-2026-T${n(info)}01`)).toBeVisible();
  await page.goto("/sw/staff/membership?tab=members");
  await expect(page.locator("main").getByRole("alert")).toContainText("Huna ruhusa ya kuona orodha hii.");
  await page.goto("/sw/staff/dashboard");
  await expect(page.locator("main").getByRole("alert")).toContainText("Huna ruhusa");
  await page.goto("/sw/staff/audit");
  await expect(page.locator("main").getByRole("alert")).toContainText("Wasimamizi pekee"); // a staff role is not an admin
  await expect(page.locator('#member-sidebar a[href="/sw/staff/audit"]')).toHaveCount(0);
});

test("approving needs the payment check; the member number comes from the database", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership");
  await rowOf(page, `APP-2026-T${k}01`).getByRole("link", { name: "Pitia" }).click();
  const panel = page.getByRole("group", { name: "Pitia" });
  await panel.getByRole("button", { name: "Hifadhi" }).click();
  await expect(panel.getByRole("status")).toContainText("Thibitisha kwanza kuwa malipo yamekaguliwa.");
  await panel.getByRole("checkbox").check();
  await panel.getByRole("button", { name: "Hifadhi" }).click();
  await expect(panel.getByRole("status")).toContainText(/Ombi limeidhinishwa\. Namba ya uanachama: TDSP\/\d+\/2026\./);
  await page.goto("/sw/staff/membership?tab=members");
  await expect(rowOf(page, `Mwombaji ${k} Idhini`)).toBeVisible();
});

test("sending back or rejecting needs a note; the person cannot decide on their own application", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership");
  await rowOf(page, `APP-2026-T${k}02`).getByRole("link", { name: "Pitia" }).click();
  const panel = page.getByRole("group", { name: "Pitia" });
  await panel.getByLabel("Uamuzi").selectOption("rejected");
  await panel.getByRole("button", { name: "Hifadhi" }).click();
  await expect(panel.getByRole("status")).toContainText("Andika maelezo");
  await panel.getByLabel(/Maelezo/).fill("Taarifa hazijakamilika.");
  await panel.getByRole("button", { name: "Hifadhi" }).click();
  await expect(panel.getByRole("status")).toContainText("Imehifadhiwa.");
  await page.goto("/sw/staff/membership");
  await expect(rowOf(page, `APP-2026-T${k}02`)).toContainText("Limekataliwa");
  await expect(rowOf(page, `APP-2026-T${k}02`).getByRole("link", { name: "Pitia" })).toHaveCount(0); // decided: no second decision

  await rowOf(page, "APP-2026-T009").getByRole("link", { name: "Pitia" }).click();
  const own = page.getByRole("group", { name: "Pitia" });
  await own.getByLabel("Uamuzi").selectOption("needs_correction");
  await own.getByLabel(/Maelezo/).fill("Jaribio.");
  await own.getByRole("button", { name: "Hifadhi" }).click();
  await expect(own.getByRole("status")).toContainText("Huwezi kuamua kuhusu ombi au uanachama wako mwenyewe.");
});

test("members: status and category changes need a reason and report only a real result", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/membership?tab=members");
  await rowOf(page, `TDSP/01${k}0/2026`).getByRole("button", { name: "Simamia" }).click();
  const panel = page.getByRole("group", { name: "Simamia" });
  await panel.getByLabel("Hali mpya").selectOption("suspended");
  await panel.getByRole("button", { name: "Hifadhi" }).first().click();
  await expect(panel.getByRole("status")).toContainText("Andika sababu.");
  await panel.getByLabel(/Sababu/).fill("Malipo hayajakamilika.");
  await panel.getByRole("button", { name: "Hifadhi" }).first().click();
  await expect(panel.getByRole("status")).toContainText("Imehifadhiwa.");
  await page.reload();
  await expect(rowOf(page, `TDSP/01${k}0/2026`)).toContainText("Amesimamishwa");
});

test("English wording and no horizontal overflow", async ({ page }) => {
  await signIn(page, "staff@example.com");
  for (const path of ["dashboard", "membership", "membership?tab=members", "reports"]) {
    await page.goto(`/en/staff/${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await noOverflow(page), path).toBe(true);
  }
  await page.goto("/en/staff/membership");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Membership");
  await expect(page.getByRole("link", { name: "Applications" })).toBeVisible();
});

test("one staff sign-in link: no create-account path, signs in to the staff area, nothing is advertised", async ({ page }) => {
  for (const [lang, title] of [["sw", "Ingia kwa wafanyakazi"], ["en", "Staff sign-in"]] as const) {
    await page.goto(`/${lang}/staff/login`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.locator("main").locator(`a[href="/${lang}/join"]`)).toHaveCount(0); // the card has no create-account path: staff are given access (the public header keeps its own Join button)
    await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
    expect(await noOverflow(page), `${lang} overflow`).toBe(true);
  }
  await page.goto("/sw");
  await expect(page.locator('a[href*="/staff"]')).toHaveCount(0); // never linked from the public site

  await page.goto("/sw/staff/login");
  await page.locator("#email").fill("nobody@example.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/sw\/staff\/login$/);

  await page.locator("#email").fill("staff@example.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/staff\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Habari za (asubuhi|mchana|jioni), Mfanyakazi Wa Majaribio$/); // the dashboard greets the signed-in person by name
});

test("signing in through the staff link without staff power still shows nothing", async ({ page }) => {
  await page.goto("/sw/staff/login");
  await page.locator("#email").fill("member@example.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForTimeout(1500);
  expect((await page.goto("/sw/staff/dashboard"))?.status()).toBe(404);
});

test("market listings: rejecting needs a reason; approval is confirmed and then persists", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/listings");
  const produce = `Zao la ukaguzi ${k}`;
  await rowOf(page, produce).getByRole("button", { name: "Fungua" }).click();
  await page.getByRole("button", { name: "Kataa" }).filter({ visible: true }).click();
  await expect(page.getByText("Andika sababu ya kukataa.").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Idhinisha" }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ndiyo, endelea" }).click();
  await expect(rowOf(page, produce)).toContainText("Limeidhinishwa");
  await page.reload();
  await expect(rowOf(page, produce)).toContainText("Limeidhinishwa");
  expect(await noOverflow(page)).toBe(true);
});

test("service providers: add as a draft, then publish after confirming", async ({ page }, info) => {
  const name = `Mtoa ${info.project.name}`;
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/providers");
  await page.locator("main").getByRole("button", { name: "Ongeza mtoa huduma" }).click(); // the add form opens in a modal
  const form = page.getByRole("dialog").getByRole("form", { name: "Ongeza mtoa huduma" });
  await form.getByRole("button", { name: "Ongeza mtoa huduma" }).click();
  await expect(form.getByText("Andika jina na uchague aina ya huduma.")).toBeVisible();
  await form.getByLabel("Jina la mtoa huduma").fill(name);
  await form.getByLabel("Aina ya huduma").selectOption("syn");
  await form.getByLabel(/^Simu/).fill("0689");
  await form.getByRole("button", { name: "Ongeza mtoa huduma" }).click();
  await expect(form.getByText(/Simu ianze na \+255/)).toBeVisible();
  await form.getByLabel(/^Simu/).fill("");
  await form.getByRole("button", { name: "Ongeza mtoa huduma" }).click();
  await expect(form.getByText("Mtoa huduma ameongezwa kama rasimu.")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Funga" }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(rowOf(page, name)).toContainText("Rasimu");
  await rowOf(page, name).getByRole("button", { name: "Fungua" }).click(); // edit and status open in a modal titled with the provider's name
  const modal = page.getByRole("dialog").filter({ hasText: name });
  await expect(modal).toBeVisible();
  await modal.getByLabel("Uchapishaji").selectOption("published");
  await modal.getByRole("button", { name: "Hifadhi hali" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ndiyo, endelea" }).click();
  await expect(modal.getByText(/imehifadhiwa|Hali/i).first()).toBeVisible();
  await modal.getByRole("button", { name: "Funga" }).first().click();
  await expect(rowOf(page, name)).toContainText("Imechapishwa");
  expect(await noOverflow(page)).toBe(true);
});

test("listings and providers need their permissions; no categories means no add form", async ({ page }) => {
  await signIn(page, "staffapps@example.com");
  await page.goto("/sw/staff/listings");
  await expect(page.locator("main").getByRole("alert")).toContainText("marketplace.manage");
  await page.goto("/sw/staff/providers");
  await expect(page.locator("main").getByRole("alert")).toContainText("providers.manage");
  await page.context().clearCookies();
  await signIn(page, "staffnocat@example.com");
  await page.goto("/sw/staff/providers");
  await expect(page.getByTestId("no-categories")).toBeVisible();
  await expect(page.getByRole("form", { name: "Ongeza mtoa huduma" })).toHaveCount(0);
});

test("matching: staff pick an approved listing for a buyer's need and it is recorded", async ({ page }, info) => {
  const product = `Hitaji la mnunuzi ${n(info)}`;
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/listings");
  await rowOf(page, product).getByRole("button", { name: "Fungua" }).click();
  await page.getByRole("button", { name: "Unganisha", exact: true }).filter({ visible: true }).click();
  await expect(page.getByText("Chagua tangazo kwanza.").filter({ visible: true })).toBeVisible();
  await page.getByLabel("Tangazo lililoidhinishwa").filter({ visible: true }).selectOption("lst-ok");
  await page.getByRole("button", { name: "Unganisha", exact: true }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ndiyo, endelea" }).click();
  await expect(rowOf(page, product)).toContainText("Limeunganishwa");
  await page.reload();
  await expect(rowOf(page, product)).toContainText("Limeunganishwa");
  expect(await noOverflow(page)).toBe(true);
});


test("signing in on the ordinary login page sends staff to the staff area and members to their pages", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  for (const [email, expected] of [["staff@example.com", /\/sw\/staff/], ["member@example.com", /\/sw\/(member\/dashboard|akaunti)/]] as const) {
    await page.context().clearCookies();
    await page.goto("/sw/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill("synthetic-pass-1");
    await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
    await page.waitForURL(expected);
    expect(page.url()).toMatch(expected);
  }
});

test("review page: the applicant, their documents, the receipts and the decision are on one page", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, "staff@example.com");
  await page.goto("/en/staff/membership");
  await rowOf(page, `APP-2026-T${k}03`).getByRole("link", { name: "Review" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/staff/membership/app-${k}3$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`Mwombaji ${k} Pitia`);
  for (const h of ["Applicant", "Documents", "Payment receipts", "Decision"]) await expect(page.getByRole("heading", { name: h, level: 2 })).toBeVisible();
  await expect(page.locator("main")).toContainText("Mkulima"); // detail from staff_application_detail
  await page.getByRole("button", { name: "Show private details" }).click();
  await expect(page.getByAltText("Applicant's photo")).toBeVisible();
  await page.getByRole("button", { name: "Open identification document" }).click();
  await expect(page.locator("figure").first()).toBeVisible(); // the ID document is shown on the page, not only behind a link
  expect(await noOverflow(page)).toBe(true);
  await page.goto("/en/staff/membership/not-a-real-id");
  await expect(page.locator("main").getByRole("alert")).toContainText("not found");
});

test("payments ledger: filter by status, open a payment in a modal, and fall back to the waiting queue without migration 0030", async ({ page, request }, info) => {
  await signIn(page, "staff@example.com");
  await page.goto("/en/staff/payments");
  await expect(page.getByRole("heading", { name: "Membership payments" })).toBeVisible();
  await expect(page.getByText("Verified (received)")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  if (info.project.name !== "desktop") return; // the switch below is shared by all viewports, so only one project flips it
  await request.get("http://127.0.0.1:54999/ledger-missing?on=1");
  try {
    await page.goto("/en/staff/payments");
    await expect(page.getByText(/database update \(0030\)/)).toBeVisible();
    await expect(page.getByText("Verified (received)")).toHaveCount(0); // no invented history
  } finally { await request.get("http://127.0.0.1:54999/ledger-missing?on=0"); }
});

test("farmers and groups: totals, counts by region, districts in a modal, and sample data is labelled", async ({ page }) => {
  await signIn(page, "staff@example.com");
  await page.goto("/en/staff/farmers");
  await expect(page.getByRole("heading", { name: "Farmers and groups by region" })).toBeVisible();
  await expect(page.getByTestId("sample-note")).toContainText("sample data");
  const dodoma = page.locator("li, tr").filter({ hasText: "Dodoma" }).filter({ visible: true }).first();
  await expect(dodoma).toContainText("12"); // 7 + 5 active farmers in its two districts
  await dodoma.getByRole("button", { name: "Open" }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Chamwino");
  await expect(modal).toContainText("Kongwa");
  await modal.getByRole("button", { name: "Close" }).first().click();
  expect(await noOverflow(page)).toBe(true);
  await page.goto("/sw/staff/farmers");
  await expect(page.getByRole("heading", { name: "Wakulima na vikundi kwa mkoa" })).toBeVisible();
});

test("documents: upload in a modal, the draft appears in the list, then publish after confirming", async ({ page }, info) => {
  const code = `TDSP-TEST-DOC-00${n(info)}`;
  const title = `Waraka wa majaribio ${n(info)}`;
  await signIn(page, "staff@example.com");
  await page.goto("/en/staff/documents");
  await page.locator("main").getByRole("button", { name: "Upload a new public document" }).click(); // the upload form opens in a modal
  const modal = page.getByRole("dialog");
  const form = modal.getByRole("form", { name: "Upload a new public document" });
  await form.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(form.getByText(/Enter both titles/)).toBeVisible();
  await form.getByLabel("Title (Kiswahili)").fill(title);
  await form.getByLabel("Title (English)").fill(`Test document ${n(info)}`);
  await form.getByLabel("Document ID").fill(code);
  await form.getByLabel(/^File/).setInputFiles({ name: "sera.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 synthetic") });
  await form.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(form.getByText("The document was saved as a draft.")).toBeVisible();
  await modal.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(rowOf(page, `Test document ${n(info)}`)).toContainText("Draft"); // drafts are listed, not lost
  await rowOf(page, `Test document ${n(info)}`).getByRole("button", { name: "Open" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, continue" }).click();
  await expect(page.getByRole("dialog").getByText("The document is now public.")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
  await expect(rowOf(page, `Test document ${n(info)}`)).toContainText("Published");
  expect(await noOverflow(page)).toBe(true);
});

test("sidebar: links sit in collapsible groups; the group of the open page stays open; a group with no allowed item is not shown", async ({ page }, info) => {
  await signIn(page, "staff@example.com");
  await page.goto("/en/staff/payments");
  if (info.project.name !== "desktop") await page.getByRole("button", { name: "Open menu" }).first().click();
  const nav = page.locator("#member-sidebar nav");
  for (const g of ["People & Membership", "Financial Management", "Operations", "Administration"]) await expect(nav.getByRole("button", { name: g })).toBeVisible();
  const finance = nav.getByRole("button", { name: "Financial Management" });
  await expect(finance).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Payments & Receipts" })).toHaveAttribute("aria-current", "page"); // the open page is marked
  await finance.click();
  await expect(finance).toHaveAttribute("aria-expanded", "false");
  await expect(nav.getByRole("link", { name: "Funding" })).toBeHidden();
  await nav.getByRole("button", { name: "Operations" }).click();
  await nav.getByRole("button", { name: "Operations" }).click(); // closes then opens again
  await expect(nav.getByRole("link", { name: "Documents" })).toBeVisible();
  await nav.getByRole("link", { name: "Documents" }).click();
  await expect(page).toHaveURL(/\/en\/staff\/documents$/);
  expect(await noOverflow(page)).toBe(true);
});

test("the bell counts payment receipts waiting for an administrator, not only applications and requests", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/dashboard");
  // Stand-in: work queue 2 applications + 1 request, plus 3 joining and 2 package receipts waiting (admin summary) = 8.
  await expect(page.locator('header a[aria-label*=": "]').first()).toHaveAttribute("aria-label", /: 8$/);
});
