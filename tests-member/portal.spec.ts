import { expect, test, type Page } from "@playwright/test";

// My Profile is no longer in the sidebar: it lives in the header account menu (tests-member/account-menu.spec.ts).
const ORDER_SW = ["Dashibodi", "Uanachama Wangu", "Maombi ya Huduma", "Masoko", "Mafunzo", "Nyaraka", "Ujasiriamali", "Ajira na Fursa za Kazi", "Arifa", "Mipangilio"];
const SLUGS = ["dashboard", "membership", "service-requests", "markets", "training", "documents", "entrepreneurship", "jobs", "notifications", "settings"];

async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
}
/** Below 900px the shared sidebar is a drawer opened from the header. */
async function openMenu(page: Page) {
  const burger = page.locator("button[aria-controls=member-sidebar]");
  if ((await burger.isVisible()) && (await page.locator("#member-sidebar").getAttribute("data-open")) !== "true") await burger.click();
}
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("approved member lands on the dashboard with their own information", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/\/sw\/member\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashibodi");
  await expect(page.locator("#db-welcome")).toContainText(/Habari za (asubuhi|mchana|jioni), /);
  await expect(page.getByText("Mwanachama hai", { exact: true })).toBeVisible();
  const card = page.getByRole("region", { name: "Muhtasari wa uanachama wako" });
  for (const text of ["Hai", "Kategoria ya Uanachama", "TDSP/0001/2026", "Tarehe ya maombi", "Tarehe ya kuidhinishwa"]) await expect(card).toContainText(text);
  await expect(page.locator("main")).toContainText("Huduma Zangu");
  await expect(page.locator("main")).not.toContainText(/\d+%/); // usage is not tracked: no invented percentage
  await expect(page.locator("main")).not.toContainText(/20,000|50,000|100,000/);
  await noOverflow(page);
  expect(errors).toEqual([]);
  if (info.project.name === "desktop") await page.screenshot({ path: "test-results/member-dashboard-1440.png", fullPage: true });
});

test("member menu: order, active item, every link works, no overflow", async ({ page }, info) => {
  // Phones use the bottom bar and its Zaidi sheet instead (tests-member/bottom-nav.spec.ts).
  test.skip(info.project.name === "phone", "phones use the bottom bar and the Zaidi sheet");
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  const menu = page.getByRole("navigation", { name: "Menyu ya mwanachama" });
  await openMenu(page);
  await expect(menu.getByRole("link")).toHaveText(ORDER_SW);
  // Every icon is drawn at full size, and no label is clipped.
  expect(await menu.locator("a svg:not([data-locked])").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))).toEqual(Array(10).fill(22));
  expect(await menu.getByRole("link").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth).length)).toBe(0);
  for (const [i, slug] of SLUGS.entries()) {
    await openMenu(page);
    await menu.getByRole("link", { name: ORDER_SW[i] }).click();
    await expect(page).toHaveURL(new RegExp(`/sw/member/${slug}$`));
    const heading = ORDER_SW[i] === "Ujasiriamali" ? "Ujasiriamali na Maendeleo ya Biashara" : ORDER_SW[i] === "Nyaraka" ? "TDSP Document Centre" : ORDER_SW[i] === "Ajira na Fursa za Kazi" ? "Ajira na Fursa za Kazi" : ORDER_SW[i];
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await openMenu(page);
    await expect(menu.locator("[aria-current=page]")).toHaveText(ORDER_SW[i] === "Ajira na Fursa za Kazi" ? "Tafuta Ajira" : ORDER_SW[i]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await noOverflow(page);
  }
  await page.goto("/en/member/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
  expect(await page.locator("main").innerText()).not.toMatch(/Dashibodi|Uanachama|Mipangilio/);
  // Unknown member address: "not found" content. The status is 200 because loading.tsx streams the response.
  await page.goto("/sw/member/admin");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ukurasa haujapatikana");
  expect((await page.goto("/sw/admin"))?.status()).toBe(404);
});

test("signed in without a membership: no member access", async ({ page }) => {
  await signIn(page, "applicant@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByText("Bado si mwanachama")).toBeVisible();
  for (const slug of SLUGS) {
    await page.goto(`/sw/member/${slug}`);
    await expect(page, slug).toHaveURL(/\/sw\/akaunti$/);
  }
  await expect(page.locator("main")).not.toContainText("TDSP/0001");
});

test("membership lookup fails: error state, no member data, not called a non-member", async ({ page }) => {
  await signIn(page, "broken@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await expect(page.getByRole("alert").filter({ hasText: "Hatukuweza kuthibitisha uanachama" })).toBeVisible();
  await expect(page.getByText("Bado si mwanachama")).toHaveCount(0);
  await page.goto("/sw/member/dashboard");
  await expect(page.getByRole("alert").filter({ hasText: "Hatukuweza kuthibitisha uanachama" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Menyu ya mwanachama" })).toHaveCount(0);
  await expect(page.locator("section[aria-labelledby=db-membership]")).toHaveCount(0);
});

test("missing values show an empty state, not invented ones", async ({ page }) => {
  await signIn(page, "sparse@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  await expect(page.getByRole("region", { name: "Muhtasari wa uanachama wako" }).getByText("Haijarekodiwa")).toHaveCount(2);
});

test("every query is filtered to the signed-in user", async ({ page, request }) => {
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto("/sw/member/membership?user_id=00000000-0000-4000-8000-000000000002");
  await expect(page.locator("main")).toContainText("TDSP/0001/2026"); // the member's own number (the page no longer repeats the name)
  const log: { table: string; query: string; as: string }[] = await (await request.get("http://127.0.0.1:54999/log")).json();
  // rpc calls act on the caller only (auth.uid() inside the database function) and carry no filter.
  const mine = log.filter((l) => l.as === "member@example.com" && !l.table.startsWith("rpc/"));
  expect(mine.length).toBeGreaterThan(0);
  const own = "00000000-0000-4000-8000-000000000001";
  for (const l of mine) {
    const filter = l.table === "profiles" ? `id=eq.${own}` : `user_id=eq.${own}`;
    expect(l.query, l.table).toContain(filter);
  }
});

test("sign-out from the account menu closes member access", async ({ page }) => {
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  await page.locator("summary[aria-label='Menyu ya akaunti']").click();
  await page.getByRole("button", { name: "Ondoka" }).click();
  await expect(page).toHaveURL(/\/sw\/login$/);
  await page.goto("/sw/member/dashboard");
  await expect(page).toHaveURL(/\/sw\/login$/);
});

test("header: no public Login or Join for a signed-in member", async ({ page }, info) => {
  const banner = page.getByRole("banner");
  const join = banner.getByRole("link", { name: "Jiunge na TDSP" });
  const login = banner.getByRole("link", { name: "Ingia", exact: true });
  const mine = banner.getByRole("link", { name: "Akaunti Yangu" });
  await page.goto("/sw");
  if (info.project.name === "desktop") await expect(join).toBeVisible();
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  for (const link of [join, login, mine]) await expect(link).toHaveCount(0); // member header has the account menu
  await page.goto("/sw");
  await expect(join).toHaveCount(0);
  await expect(login).toHaveCount(0);
  if (info.project.name === "desktop") {
    await mine.click();
    await expect(page).toHaveURL(/\/sw\/member\/dashboard$/);
    await page.locator("summary[aria-label='Menyu ya akaunti']").click();
    await page.getByRole("button", { name: "Ondoka" }).click();
    await expect(page).toHaveURL(/\/sw\/login$/);
    await expect(join).toBeVisible(); // public buttons return after sign-out
  }
});

test("account menu closes on navigation and Escape; language switch keeps the page", async ({ page }) => {
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  const menu = page.locator("details");
  const summary = page.locator("summary[aria-label='Menyu ya akaunti']");
  await summary.click();
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await summary.click();
  await menu.getByRole("link", { name: "Mipangilio" }).click();
  await expect(page).toHaveURL(/settings$/);
  await expect(menu).not.toHaveAttribute("open", "");
  await page.goto("/sw/member/dashboard");
  await page.getByRole("link", { name: "English", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/en\/member\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard"); // wait for the English page to replace the Swahili one
  // Next keeps the previous (Swahili) page hidden in the DOM, so only look at what is visible.
  const card = page.getByRole("region", { name: "Your membership summary" }).filter({ visible: true });
  await expect(card).toContainText("Membership number");
});

test("layout from 320px to 1440px: no overflow, card columns, content clears the bottom bar", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one sweep is enough");
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  for (const lang of ["sw", "en"]) {
    for (const width of [320, 360, 390, 639, 640, 768, 899, 900, 1024, 1199, 1200, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${lang}/member/dashboard`);
      const tag = `${lang} ${width}`;
      await noOverflow(page);
      const columns = (selector: string) => page.locator(selector).evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
      expect(await columns("#main ul"), tag).toBe(width >= 1200 ? 4 : 2);
      const clipped = await page.locator("#main h1, #main h2, #main h3, #main dt, #main dd, #main a").evaluateAll(
        (els) => els.filter((e) => (e as HTMLElement).offsetParent && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1).map((e) => e.textContent),
      );
      expect(clipped, tag).toEqual([]);
      // The member number is never split across lines (found with a real number at about 1200px).
      const split = await page.locator("dd[data-keep]").evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.5).map((e) => e.textContent));
      expect(split, tag).toEqual([]);
      expect(await page.locator("button[aria-controls=member-menu]").isVisible(), tag).toBe(false); // phones use the bottom bar and the Zaidi sheet
      if (width < 900) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const bar = (await page.getByRole("navigation", { name: /Menyu ya chini|bottom/i }).boundingBox())!;
        const last = (await page.getByRole("contentinfo").locator("p").last().boundingBox())!;
        expect(last.y + last.height, tag).toBeLessThanOrEqual(bar.y + 1);
      }
    }
  }
});

test("member pages use their own shell: no public header, footer links or public bottom bar", async ({ page }, info) => {
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  for (const lang of ["sw", "en"]) {
    for (const slug of ["dashboard", "profile", "membership", "settings", "markets"]) {
      await page.goto(`/${lang}/member/${slug}`);
      const tag = `${lang}/${slug}`;
      // Exactly one banner, one main, one footer: the member ones.
      await expect(page.getByRole("banner"), tag).toHaveCount(1);
      await expect(page.locator("main"), tag).toHaveCount(1);
      await expect(page.getByRole("contentinfo"), tag).toHaveCount(1);
      // Nothing of the public site's navigation.
      await expect(page.locator("#site-nav"), tag).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: /Viungo vya chini|Footer links|Menyu kuu|Main/ }), tag).toHaveCount(0);
      await expect(page.getByRole("link", { name: /^(Huduma|Services|Habari & Fursa|News & Opportunities|Mawasiliano|Contact)$/ }), tag).toHaveCount(0);
      // The way back to the public site stays available, and the language choice is kept.
      await expect(page.getByRole("contentinfo").getByRole("link", { name: lang === "sw" ? "Rudi kwenye tovuti" : "Back to website" }), tag).toHaveAttribute("href", `/${lang}`);
      // Phones and small tablets: the member bottom bar: four member links and the More button.
      const bar = page.getByRole("navigation", { name: lang === "sw" ? "Menyu ya chini ya mwanachama" : "Member bottom menu" });
      if (info.project.name === "desktop") await expect(bar).toBeHidden();
      else {
        await expect(bar.getByRole("link")).toHaveCount(4);
        await expect(bar.getByRole("button")).toHaveCount(1);
        await expect(bar.locator("[aria-current=page]")).toHaveCount(slug === "markets" || slug === "settings" ? 0 : 1);
      }
      await noOverflow(page);
      if (lang === "sw" && slug === "dashboard") await page.screenshot({ path: `test-results/member-shell/${info.project.name}.png`, fullPage: true });
      // Viewport capture: the fixed bottom bar sits at the real bottom of the screen.
      if (lang === "sw" && slug === "dashboard") await page.screenshot({ path: `test-results/member-shell/${info.project.name}-viewport.png` });
    }
  }
  // Public pages keep the public chrome after visiting the portal.
  await page.goto("/sw/masoko");
  await expect(page.locator("#site-nav")).toHaveCount(1);
  await expect(page.locator("nav[aria-label='Menyu ya chini']")).toHaveCount(1);
});

/* ---- Membership application (Phase A): sign-up data, status, dashboard gate ---- */
const apiLog = async (request: import("@playwright/test").APIRequestContext) =>
  (await (await request.get("http://127.0.0.1:54999/log")).json()) as { table: string; query?: string; method: string; as: string | null; body?: { email: string; hasPassword: boolean; data: Record<string, unknown>; type?: string } }[];

const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

test("join: the account is created with the applicant's answers, nobody is told they are a member, and nothing is submitted without a session", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  const consoleText: string[] = [];
  page.on("console", (m) => consoleText.push(m.text()));
  await page.goto("/sw/join");
  await page.waitForLoadState("networkidle"); // let the form hydrate, or the first typed value can be wiped
  const next = () => page.locator("form").getByRole("button", { name: "Endelea" }).click();
  await page.getByLabel(/^Jina Kamili/).fill("Neema Mushi");
  await page.getByLabel(/^Barua pepe/).fill("neema.join@example.com");
  await page.getByLabel(/^Namba ya Simu/).fill("689 671 666");
  await page.getByLabel(/^Nenosiri/).first().fill("password123");
  await page.getByLabel(/^Thibitisha Nenosiri/).fill("password123");
  await page.getByRole("radio", { name: "Mwanamke" }).check();
  await page.locator("#dateOfBirth").fill("1990-03-14");
  await page.locator("input[type=file]").first().setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await next();
  await page.getByRole("radio", { name: "NIDA" }).check();
  await page.locator("#idNumber").fill("19900314000010000123");
  await page.locator("#idDocument").setInputFiles({ name: "nida.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% SYNTHETIC ID DOCUMENT - NOT A REAL ID\n%%EOF") });
  await page.locator("#region").fill("Dar es Salaam");
  await page.locator("#district").fill("Temeke");
  await page.locator("#ward").fill("Mbagala");
  await page.getByRole("checkbox", { name: /miaka 18/ }).check();
  await next();
  await page.getByRole("radio", { name: "Nyingine" }).check();
  await page.locator("#applicantTypeOther").fill("Mfugaji wa nyuki");
  await next();
  await page.locator('input[name="membershipCategory"][value="hai"]').check();
  await next();
  await next(); // fees step is informational
  await page.getByRole("checkbox", { name: /Nathibitisha kuwa taarifa/ }).check();
  await page.getByRole("checkbox", { name: /Ninakubali/ }).check();
  await page.locator("form").getByRole("button", { name: "Tuma Ombi la Uanachama" }).dblclick(); // a double click must not sign up twice
  // The account exists but nothing is claimed yet: the person is asked for the emailed 6-digit code.
  await expect(page.getByRole("heading", { name: "Thibitisha barua pepe yako" })).toBeVisible();
  await expect(page.getByText(/Akaunti yako imefunguliwa/)).toHaveCount(0);
  await expect(page.getByText(/Hujawa mwanachama bado/)).toHaveCount(0);
  await expect(page.getByText(/APP-20/)).toHaveCount(0); // no reference before a verified sign-in
  const log = await apiLog(request);
  const signup = log.find((l) => l.table === "auth/signup" && l.body?.email === "neema.join@example.com");
  expect(log.filter((l) => l.table === "auth/signup" && l.body?.email === "neema.join@example.com")).toHaveLength(1);
  expect(signup?.body?.hasPassword).toBe(true);
  expect(signup?.body?.data).toMatchObject({ full_name: "Neema Mushi", applicant_type: "other", applicant_type_other: "Mfugaji wa nyuki", adult: true, phone: "+255689671666", gender: "female", requested_category: "hai", date_of_birth: "1990-03-14", id_type: "nida", id_number: "19900314000010000123" });
  // Signed up, email not verified yet: the photograph is ALREADY saved (a refresh cannot lose it), but nothing is submitted until the code is accepted.
  const own = log.filter((l) => !(l as { as?: string | null }).as || (l as { as?: string | null }).as === "neema.join@example.com");
  expect(own.filter((l) => l.table.startsWith("/storage/v1/object/applicant-photos/")).length).toBe(1);
  expect(own.filter((l) => l.table.includes("submit_membership_application"))).toEqual([]);
  // TDSP's own server emailed one code to the applicant (the test sink stands in for SMTP).
  const mails = (await (await request.get("http://127.0.0.1:54999/mails")).json()) as { to: string; subject: string; text: string }[];
  const mine = mails.filter((m) => m.to === "neema.join@example.com");
  expect(mine).toHaveLength(1);
  expect(mine[0].subject).toBe("Msimbo wako wa uthibitisho wa TDSP");
  const realCode = mine[0].text.match(/\b\d{6}\b/)![0];
  // Code checks: empty, wrong format, wrong code. None of them verifies the email or uploads anything.
  const consumed = async () => (await apiLog(request)).filter((l) => l.table === "rpc/consume_email_code").length;
  const consumedBefore = await consumed();
  const verify = page.locator("form").getByRole("button", { name: "Thibitisha", exact: true });
  await verify.click();
  await expect(page.getByRole("alert").filter({ hasText: "Weka msimbo wa tarakimu 6." })).toBeVisible();
  await page.getByLabel(/^Msimbo wa tarakimu 6/).fill("12ab34");
  await expect(page.getByLabel(/^Msimbo wa tarakimu 6/)).toHaveValue("1234"); // letters are dropped as typed
  await verify.click();
  await expect(page.getByRole("alert").filter({ hasText: "Msimbo una tarakimu 6 tu." })).toBeVisible();
  await page.getByLabel(/^Msimbo wa tarakimu 6/).fill(realCode === "000000" ? "111111" : "000000");
  await verify.click();
  await expect(page.getByText(/Msimbo si sahihi au umeisha muda/)).toBeVisible();
  expect((await apiLog(request)).filter((l) => l.table.startsWith("/storage/v1/object/applicant-photos/") && (l as { as?: string | null }).as === "neema.join@example.com").length).toBe(1); // wrong codes upload nothing more
  // Resend is on a cooldown, then the right code verifies the email and finishes the sign-up.
  await expect(page.getByRole("button", { name: /Unaweza kutuma tena baada ya sekunde/ })).toBeDisabled();
  await page.getByLabel(/^Msimbo wa tarakimu 6/).fill(realCode);
  await verify.click();
  await expect(page).toHaveURL(/\/sw\/akaunti$/); // signed in by the code step: straight to the account, no second login
  await expect(page.getByText(/Hujawa mwanachama bado|Bado si mwanachama/).first()).toBeVisible();
  const after = await apiLog(request);
  expect(await consumed()).toBe(consumedBefore + 2); // only the two well-formed codes reached the database
  expect(JSON.stringify(after)).not.toContain(realCode); // the code is never logged
  expect(after.filter((l) => l.table.startsWith("/storage/v1/object/applicant-photos/") && (l as { as?: string | null }).as === "neema.join@example.com").length).toBe(1); // saved once, at sign-up; verifying the code does not upload it again
  // Sensitive values never appear in the browser console.
  expect(consoleText.join("\n")).not.toMatch(/19900314000010000123|1990-03-14|password123/);
  // Declarations (unapproved wording, D15/D27), the photograph and passwords are never sent in the metadata.
  const sent = Object.keys(signup?.body?.data ?? {});
  for (const k of ["areas", "dob", "photo", "photo_path", "declarations", "password", "confirmPassword", "consent"]) expect(sent).not.toContain(k);
  // No application, and no anonymous call to the submit function.
  expect(log.filter((l) => l.table.includes("submit_membership_application") && l.as === null)).toEqual([]);
  expect(log.filter((l) => l.table === "membership_applications" && l.method !== "GET")).toEqual([]);
});

test("applicant without an application: submits once, then sees the status; the dashboard stays closed", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "newapp@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  const card = page.locator("section[aria-labelledby=mb-application]");
  await expect(card).toContainText("Bado hujatuma ombi la uanachama.");
  // The database refuses to take an application while date of birth, identification or photograph are missing.
  await card.getByRole("button", { name: "Tuma ombi la uanachama" }).click();
  await expect(card.getByRole("alert")).toContainText("kamilisha taarifa za usimamizi wa uanachama");
  await expect(card.getByRole("button", { name: "Tuma ombi la uanachama" })).toBeEnabled();
  const details = page.locator("section[aria-labelledby=mb-details]");
  await details.locator("#acct-dob").fill("1990-03-14");
  await details.getByRole("button", { name: "Hifadhi tarehe" }).click();
  await expect(details.getByText("Tarehe imehifadhiwa.")).toBeVisible();
  await details.getByRole("radio", { name: "NIDA" }).check();
  await details.locator("#acct-id-number").fill("19900314000010000123");
  await details.getByRole("button", { name: "Hifadhi", exact: true }).click();
  await expect(details.getByRole("radio", { name: "NIDA" })).toHaveCount(0);
  await details.locator("input[type=file]").first().setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await details.getByRole("button", { name: "Pakia picha" }).click();
  await details.locator("#acct-id-document").setInputFiles({ name: "nida.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% SYNTHETIC ID DOCUMENT - NOT A REAL ID\n%%EOF") });
  await details.getByRole("button", { name: "Pakia nakala" }).click();
  await expect(details.getByText("Imehifadhiwa kwenye kumbukumbu zako.")).toBeVisible();
  await card.getByRole("button", { name: "Tuma ombi la uanachama" }).click();
  await expect(card).toContainText("APP-2026-TEST0001");
  await expect(card).toContainText("Limetumwa, linasubiri uhakiki wa TDSP");
  await expect(card.getByRole("button")).toHaveCount(0); // no second submission
  await page.reload();
  await expect(card).toContainText("APP-2026-TEST0001");
  for (const slug of SLUGS) {
    await page.goto(`/sw/member/${slug}`);
    await expect(page, slug).toHaveURL(/\/sw\/akaunti$/);
  }
  const calls = (await apiLog(request)).filter((l) => l.table.includes("submit_membership_application") && l.as === "newapp@example.com");
  expect(calls).toHaveLength(2); // one refused (details missing), one accepted; never a second submission after success
});

test("application states: pending, needs correction and rejected get a message, never the dashboard", async ({ page }) => {
  const cases: [string, string, string | null][] = [
    ["pending@example.com", "Limetumwa, linasubiri uhakiki wa TDSP", null],
    ["correction@example.com", "Linahitaji marekebisho", "Tafadhali sahihisha kata yako."],
    ["rejected@example.com", "Ombi halikukubaliwa", "Maelezo ya majaribio ya kukataliwa."],
  ];
  for (const [email, status, note] of cases) {
    await page.context().clearCookies();
    await signIn(page, email);
    await expect(page, email).toHaveURL(/\/sw\/akaunti$/);
    const card = page.locator("section[aria-labelledby=mb-application]");
    await expect(card, email).toContainText(status);
    await expect(card, email).toContainText("APP-2026-TEST0001");
    if (note) await expect(card, email).toContainText(note);
    await expect(card.getByRole("button"), email).toHaveCount(0);
    await page.goto("/sw/member/dashboard");
    await expect(page, email).toHaveURL(/\/sw\/akaunti$/);
    await noOverflow(page);
  }
});

test("an incomplete profile gets a clear message instead of a raw database error", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "incomplete@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await page.locator("section[aria-labelledby=mb-application]").getByRole("button", { name: "Tuma ombi la uanachama" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Taarifa zako haziko kamili" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("profile_incomplete");
});

test("English application card is fully translated", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "pending@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await page.goto("/en/account");
  const card = page.locator("section[aria-labelledby=mb-application]");
  await expect(card).toContainText("Submitted, awaiting TDSP review");
  expect(await card.innerText()).not.toMatch(/Limetumwa|Ombi|Tuma|uhakiki/);
});

/* ---- Applicant private details (DOB, identification, photograph): collection and restrictions ---- */
test("join step 1: date of birth and photograph are required, files are checked, preview can be replaced or removed", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/en/join");
  await page.getByLabel(/^Full Name/).fill("Neema Mushi");
  await page.getByLabel(/^Email/).fill("neema.checks@example.com");
  await page.getByLabel(/^Phone Number/).fill("689 671 666");
  await page.getByLabel(/^Password/).first().fill("password123");
  await page.getByLabel(/^Confirm Password/).fill("password123");
  await page.getByRole("radio", { name: "Female" }).check();
  const next = () => page.locator("form").getByRole("button", { name: "Continue" }).click();
  await next();
  await expect(page.getByText("Please choose your date of birth.")).toBeVisible();
  await expect(page.getByText("Please add your photograph.")).toBeVisible();
  await expect(page.getByText(/only be accessible to authorized TDSP personnel and will not be publicly displayed/).first()).toBeVisible();
  await page.locator("#dateOfBirth").fill("2999-01-01");
  await next();
  await expect(page.getByText("The date of birth is not valid.")).toBeVisible();
  await page.locator("#dateOfBirth").fill("1990-03-14");
  const file = page.locator("input[type=file]").first();
  await file.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByText("This file type is not accepted. Use JPEG or PNG.")).toBeVisible();
  await file.setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(6 * 1024 * 1024, 1) });
  await expect(page.getByText("The photograph is too large. The maximum size is 5 MB.")).toBeVisible();
  await file.setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await expect(page.getByText("Photograph selected")).toBeVisible();
  await expect(page.locator("form > div:not([hidden])").getByAltText("Preview of the photograph you chose")).toBeVisible();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Photograph selected")).toHaveCount(0);
  await file.setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await next();
  // Step 2: identification is required (type and number); one type only.
  await expect(page.getByRole("radio", { name: /^(NIDA|Voter ID|Driving Licence)$/ })).toHaveCount(3);
  await page.locator("#region").fill("Dar es Salaam"); await page.locator("#district").fill("Temeke"); await page.locator("#ward").fill("Mbagala");
  await page.getByRole("checkbox", { name: /18 years old/ }).check();
  await next();
  await expect(page.getByText("Please choose an identification type.")).toBeVisible();
  await expect(page.getByText("Please enter your identification number.")).toBeVisible();
  await page.getByRole("radio", { name: "Driving Licence" }).check();
  await expect(page.getByLabel(/^Driving Licence number/)).toBeVisible();
  await page.locator("#idNumber").fill("ab");
  await next();
  await expect(page.getByText(/identification number is not valid/)).toBeVisible();
  await page.locator("#idNumber").fill("DL-4455-221");
  await next();
  await expect(page.getByText("Please add your identification document.")).toBeVisible();
  await page.locator("#idDocument").setInputFiles({ name: "nida.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% SYNTHETIC ID DOCUMENT - NOT A REAL ID\n%%EOF") });
  await next();
  await expect(page.getByRole("list", { name: "Registration steps" }).locator("[aria-current='step']")).toContainText("Occupation");
  await page.getByRole("radio", { name: "Farmer" }).check();
  await next();
  await page.locator("input[name='membershipCategory'][value='hai']").check();
  await next();
  await next();
  // Review: the ID is masked, the date and photo are shown, no unmasked number.
  await expect(page.getByText(/Driving Licence: •+1-221|Driving Licence: •+4-221|Driving Licence: [•]+-221/).or(page.getByText(/Driving Licence: •+/))).toBeVisible();
  await expect(page.getByText("DL-4455-221")).toHaveCount(0);
  await expect(page.getByText("1990-03-14")).toBeVisible();
  await expect(page.locator("form > div:not([hidden])").getByAltText("Preview of the photograph you chose")).toBeVisible();
});

test("applicant account: the photograph goes to the private bucket in the caller's own folder, then is linked; no public URL; failure can be retried", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await request.post("http://127.0.0.1:54999/reset");
  await signIn(page, "newapp@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  const card = page.locator("section[aria-labelledby=mb-details]");
  await expect(card).toContainText("Taarifa za usimamizi wa uanachama");
  // It never shows stored values, only what is still missing.
  await card.locator("input[type=file]").first().setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await card.getByRole("button", { name: "Pakia picha" }).click();
  await expect(card.getByText("Picha imepakiwa.")).toBeVisible();
  await card.locator("#acct-id-document").setInputFiles({ name: "nida.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% SYNTHETIC ID DOCUMENT - NOT A REAL ID\n%%EOF") });
  await card.getByRole("button", { name: "Pakia nakala" }).click();
  await expect(card.getByText("Nakala ya kitambulisho imepakiwa.")).toBeVisible();
  await card.locator("#acct-dob").fill("1990-03-14");
  await card.getByRole("button", { name: "Hifadhi tarehe" }).first().click();
  await expect(card.getByText("Tarehe imehifadhiwa.")).toBeVisible();
  await card.getByRole("radio", { name: "NIDA" }).check();
  await card.locator("#acct-id-number").fill("19900314000010000123");
  await card.getByRole("button", { name: "Hifadhi", exact: true }).click();
  await expect(card.getByText("Imehifadhiwa kwenye kumbukumbu zako.")).toBeVisible();
  const log = await apiLog(request);
  const store = log.filter((l) => l.table.startsWith("/storage/"));
  // The photograph goes to the private staff bucket and, as the member's own profile picture, to their own avatar folder.
  expect(store).toHaveLength(3);
  expect(store.map((l) => l.method)).toEqual(["POST", "POST", "POST"]);
  expect(store[0].table).toMatch(/^\/storage\/v1\/object\/applicant-photos\/00000000-0000-4000-8000-000000000009\/[0-9a-f-]{36}\.png$/);
  expect(store[1].table).toBe("/storage/v1/object/member-avatars/00000000-0000-4000-8000-000000000009/avatar.png");
  // The identification document goes to its own private bucket, in the caller's own folder, as a PDF.
  expect(store[2].table).toMatch(/^\/storage\/v1\/object\/applicant-id-documents\/00000000-0000-4000-8000-000000000009\/[0-9a-f-]{36}\.pdf$/);
  expect(log.some((l) => l.table.includes("/public/") || l.table.includes("sign"))).toBe(false);
  const rpc = log.filter((l) => l.table.includes("rpc/") && l.as === "newapp@example.com").map((l) => l.table.split("/").pop());
  expect(rpc).toEqual(expect.arrayContaining(["register_my_photo", "register_my_id_document", "set_my_date_of_birth", "set_my_identification"]));
  // Nothing sensitive in any request URL.
  expect(log.map((l) => l.table + l.query).join("\n")).not.toMatch(/19900314000010000123|1990-03-14/);
});

test("photo upload failure shows an error and a retry button; nothing is marked as on file", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await request.post("http://127.0.0.1:54999/reset");
  await signIn(page, "photofail@example.com");
  const card = page.locator("section[aria-labelledby=mb-details]");
  await card.locator("input[type=file]").first().setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await card.getByRole("button", { name: "Pakia picha" }).click();
  await expect(card.getByText(/Picha haikupakiwa/).first()).toBeVisible();
  await expect(card.getByRole("button", { name: "Jaribu tena" })).toBeVisible();
  await expect(card.getByText("Picha imepakiwa.")).toHaveCount(0);
});

test("a photo upload refused once (session not ready yet) is retried and saved", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await request.post("http://127.0.0.1:54999/reset");
  await signIn(page, "photoflaky@example.com");
  const card = page.locator("section[aria-labelledby=mb-details]");
  await card.locator("input[type=file]").first().setInputFiles({ name: "picha.png", mimeType: "image/png", buffer: TINY_PNG });
  await card.getByRole("button", { name: "Pakia picha" }).click();
  await expect(card.getByText("Picha imepakiwa.").first()).toBeVisible();
  await expect(card.getByText(/Picha haikupakiwa/)).toHaveCount(0);
});

test("an applicant whose files are already saved sees their saved details, no upload forms, and the application is sent once", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await request.post("http://127.0.0.1:54999/reset");
  await signIn(page, "keptfiles@example.com");
  // Photograph, ID document and details are on file: the account page shows them as saved, with no upload form and no profile form.
  await expect(page.locator("#mb-saved")).toBeVisible();
  await expect(page.getByText("Picha imehifadhiwa")).toBeVisible();
  await expect(page.getByText("Nakala ya kitambulisho imehifadhiwa")).toBeVisible();
  await expect(page.locator("section[aria-labelledby=mb-details]")).toHaveCount(0);
  await expect(page.locator("input[type=file]:not([name=receipt])")).toHaveCount(0); // no photograph or ID upload (the receipt box is a later step)
  await expect(page.locator("#pf-fullName")).toHaveCount(0); // the profile form opens only on an intentional Edit
  await page.getByRole("button", { name: "Hariri taarifa zangu" }).click();
  await expect(page.locator("#pf-fullName")).toBeVisible();
  // The application was sent for them, once; reloading does not send a second one.
  await expect(page.getByText(/APP-2026-/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(/APP-2026-/).first()).toBeVisible();
  const log: { table: string; as: string }[] = await (await request.get("http://127.0.0.1:54999/log")).json();
  expect(log.filter((l) => l.as === "keptfiles@example.com" && l.table.endsWith("rpc/submit_membership_application")).length).toBe(1);
});

test("member pages never show date of birth or identification", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "member@example.com");
  for (const slug of ["profile", "dashboard", "membership"]) {
    await page.goto(`/sw/member/${slug}`);
    const t = await page.locator("main").innerText();
    expect(t, slug).not.toMatch(/Tarehe ya Kuzaliwa|Kitambulisho|NIDA|19900314/i);
  }
});

test("a stored date of birth under the minimum age blocks submission with a clear message (the database decides, not the checkbox)", async ({ page, request }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await request.post("http://127.0.0.1:54999/reset");
  await signIn(page, "minor@example.com");
  const card = page.locator("section[aria-labelledby=mb-application]");
  await card.getByRole("button", { name: "Tuma ombi la uanachama" }).click();
  await expect(card.getByRole("alert")).toContainText("huwezi kutuma ombi bado");
  await expect(card).not.toContainText("APP-2026");
});

test("a photograph whose contents are not an image is refused even if its type says image/png", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await page.goto("/en/join");
  await page.waitForLoadState("networkidle"); // let the form hydrate before choosing a file
  await page.locator("input[type=file]").first().setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("this is plain text, not a PNG") });
  await expect(page.getByText("This file type is not accepted. Use JPEG or PNG.")).toBeVisible();
});

/* ---- Category-based dashboard (stand-in for migration 0005: shows what the SERVER returned, not RLS) ---- */
test("tiers: one dashboard for every category; each sees only its own approved services; higher ones are marked restricted; no price", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  const usage = (p: import("@playwright/test").Page) => p.locator("section[aria-labelledby=db-services]");
  for (const [who, badge] of [["kawaida", "Kawaida"], ["hai", "Hai"], ["premium", "Premium"]] as const) {
    await signIn(page, `tdspdev+${who}@gmail.com`);
    await expect(page).toHaveURL(/dashboard$/);
    // The same sections for everyone.
    await expect(page.locator("#db-welcome")).toContainText(/Habari za (asubuhi|mchana|jioni), Test /);
    for (const h of ["Huduma Zangu", "Arifa za Hivi Karibuni", "Pamoja kwa maendeleo bora"]) await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
    await expect(page.getByRole("region", { name: "Muhtasari wa uanachama wako" })).toContainText(badge);
    await expect(page.getByRole("link", { name: /Ona Huduma Zangu/ })).not.toContainText("Inatayarishwa"); // the requests page now exists, so it no longer says "being prepared"
    await expect(page.getByRole("link", { name: /Ona Huduma Zangu/ })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/TSh|TZS|20,000|50,000|100,000|\d+%|Matumizi/);
    const u = usage(page);
    if (who === "kawaida") {
      await expect(u).toContainText("Mafunzo ya jumla");
      await expect(u).toContainText("Kikomo");
      await expect(u.locator("ul").first()).not.toContainText("Ushauri wa kitaalamu");
      await expect(u.getByRole("heading", { name: "Zinazopatikana kwa aina za juu" })).toBeVisible();
      await expect(u.locator("ul").nth(1)).toContainText("Ushauri wa kitaalamu");
      await expect(u.locator("ul").nth(1)).toContainText("Huduma za Premium");
    } else if (who === "hai") {
      await expect(u.locator("ul").first()).toContainText("Mafunzo ya jumla");
      await expect(u.locator("ul").first()).toContainText("Ushauri wa kitaalamu");
      await expect(u.locator("ul").first()).not.toContainText("Huduma za Premium");
      await expect(u.locator("ul").nth(1)).toContainText("Huduma za Premium");
      await expect(u.locator("ul").nth(1)).not.toContainText("Ushauri wa kitaalamu");
    } else {
      await expect(u.locator("ul").first()).toContainText("Huduma za Premium");
      await expect(u.locator("ul").first()).toContainText("Bila kikomo");
      await expect(u.getByRole("heading", { name: "Zinazopatikana kwa aina za juu" })).toHaveCount(0);
    }
    await page.context().clearCookies();
  }
});

test("profiles: each category member sees only their own details; no placeholder email or shared phone", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  const people = [
    { email: "tdspdev+kawaida@gmail.com", number: "TDSP/0001/2026", name: "Test Kawaida", phone: "700000001", job: "Mkulima" },
    { email: "tdspdev+hai@gmail.com", number: "TDSP/0002/2026", name: "Test Hai", phone: "700000002", job: "Mjasiriamali" },
    { email: "tdspdev+premium@gmail.com", number: "TDSP/0003/2026", name: "Test Premium", phone: "700000003", job: "Mkulima" },
  ];
  for (const me of people) {
    await signIn(page, me.email);
    await expect(page).toHaveURL(/dashboard$/);
    await page.goto("/sw/member/profile");
    const main = page.locator("main");
    await expect(main).toContainText(me.email);
    await expect(page.locator("#pf-fullName")).toHaveValue(me.name);
    await expect(page.locator("#pf-phone")).toHaveValue(me.phone);
    await expect(page.locator("#pf-district")).toHaveValue("Temeke");
    await expect(page.locator("#pf-ward")).toHaveValue("Mbagala");
    await expect(page.locator("#pf-village")).toHaveValue("Kilungule");
    await expect(page.locator("#pf-occupation")).toHaveValue(me.job);
    await expect(main).not.toContainText("example.com");
    for (const other of people.filter((o) => o !== me)) {
      await expect(main).not.toContainText(other.email);
      await expect(page.locator("#pf-fullName")).not.toHaveValue(other.name);
      await expect(page.locator("#pf-phone")).not.toHaveValue(other.phone);
    }
    // No field lets a member edit category, number or status.
    await expect(page.locator("input[name=category], input[name=memberNumber], input[name=status]")).toHaveCount(0);
    // The membership number is its own, issued in sequence, and never another member's.
    await page.goto("/sw/member/membership");
    await expect(page.locator("main")).toContainText(me.number);
    for (const other of people.filter((o) => o !== me)) await expect(page.locator("main")).not.toContainText(other.number);
    await page.context().clearCookies();
  }
});

test("with no approved services, an active member sees an honest 'not approved yet' note and no invented numbers", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  await signIn(page, "member@example.com");
  await expect(page).toHaveURL(/dashboard$/);
  const panel = page.locator("section[aria-labelledby=db-services]");
  await expect(panel).toContainText("TDSP bado haijaidhinisha huduma");
  await expect(panel).not.toContainText("Huduma za Premium");
  await expect(panel.getByRole("heading", { name: "Zinazopatikana kwa aina za juu" })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/\d+%/);
});

test("suspended and expired members cannot enter the member pages and are told why; an applicant is also kept out", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one run is enough");
  for (const [email, title] of [["suspended@example.com", "Uanachama umesimamishwa"], ["expired@example.com", "Muda wa uanachama umeisha"]] as const) {
    await page.context().clearCookies();
    await signIn(page, email);
    await expect(page).toHaveURL(/\/sw\/akaunti$/);
    await expect(page.getByText(title).first()).toBeVisible();
    // Not an applicant: no application prompt, no applicant forms (date of birth, identification, photograph).
    await expect(page.getByRole("button", { name: "Tuma ombi la uanachama" })).toHaveCount(0);
    await expect(page.getByText("Taarifa za usimamizi wa uanachama")).toHaveCount(0);
    for (const slug of SLUGS) {
      await page.goto(`/sw/member/${slug}`);
      await expect(page, `${email} ${slug}`).toHaveURL(/\/sw\/akaunti$/);
    }
  }
  await page.context().clearCookies();
  await signIn(page, "applicant@example.com");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
  await page.goto("/sw/member/dashboard");
  await expect(page).toHaveURL(/\/sw\/akaunti$/);
});
