import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Project funding (TDSP-CR-2026-001, migration 0027) against the LOCAL stand-in (tests-member/fake-supabase.mjs).
// It proves what the app asks for and shows; it does NOT prove row security or the real SQL (60 rolled-back checks on DEV do).
// All names and figures are synthetic. The three viewport projects share one fake server, so each writes its own rows.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti|staff)/);
}
const k = (info: TestInfo) => ({ phone: 1, tablet: 2, desktop: 3 })[info.project.name as "phone"];
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const rowOf = (page: Page, text: string) => page.locator("li, tr").filter({ hasText: text }).filter({ visible: true }).first();
const L = {
  en: { list: "/en/projects-and-proposals", contact: "/en/contact" },
  sw: { list: "/sw/miradi-na-andiko", contact: "/sw/mawasiliano" },
} as const;

for (const lang of ["en", "sw"] as const) {
  test(`${lang}: the project list shows verified progress only for a project that has a target`, async ({ page }) => {
    await page.goto(L[lang].list);
    const funded = page.locator("a, li, article").filter({ hasText: lang === "en" ? "Synthetic Funding Project" : "Mradi wa Majaribio wa Ufadhili" }).filter({ has: page.getByTestId("funding-card") }).first();
    await expect(funded.getByTestId("funding-card")).toContainText("TSh 250,000 / TSh 1,000,000"); // the 100,000 still waiting to be checked is NOT counted
    await expect(funded.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    await expect(page.locator("main")).not.toContainText("Mfadhili Wa Majaribio"); // donor names are never public
    const none = page.locator("a, li, article").filter({ hasText: lang === "en" ? "Synthetic No-Target Project" : "Mradi wa Majaribio Bila Lengo" }).first();
    await expect(none).toBeVisible();
    await expect(none.getByTestId("funding-card")).toHaveCount(0); // no target set by staff: no bar, no figures
    expect(await noOverflow(page)).toBe(true);
  });

  test(`${lang}: the detail page shows target, collected, remaining, percentage and a Give Us Funds button`, async ({ page }) => {
    await page.goto(`${L[lang].list}/zz-funded-project`);
    const box = page.getByTestId("funding-detail");
    await expect(box).toContainText("TSh 1,000,000");
    await expect(box).toContainText("TSh 250,000");
    await expect(box).toContainText("TSh 750,000"); // remaining
    await expect(box.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    await expect(box).toContainText(lang === "en" ? "30 March 2027" : "30 Machi 2027");
    await expect(box).toContainText(lang === "en" ? "1 verified contribution" : "Mchango 1 uliothibitishwa");
    await expect(box.getByRole("button", { name: lang === "en" ? "Give Us Funds" : "Changia Mradi" })).toBeVisible(); // a button that opens a window, not a link away
    expect(await noOverflow(page)).toBe(true);
  });
}

test("paused: progress stays, the Give Us Funds button is hidden; reached: thanked, button hidden; no target: no section", async ({ page }) => {
  await page.goto("/en/projects-and-proposals/zz-paused-project");
  await expect(page.getByTestId("funding-detail")).toContainText("paused");
  await expect(page.getByRole("button", { name: "Give Us Funds" })).toHaveCount(0);
  await page.goto("/en/projects-and-proposals/zz-reached-project");
  await expect(page.getByTestId("funding-detail")).toContainText("target has been reached");
  await expect(page.getByTestId("funding-detail").getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  await expect(page.getByRole("button", { name: "Give Us Funds" })).toHaveCount(0);
  await page.goto("/en/projects-and-proposals/zz-no-target-project");
  await expect(page.getByTestId("funding-detail")).toHaveCount(0);
});

const FAKE = "http://127.0.0.1:54999";
type Mail = { to: string; replyTo?: string; subject: string; text: string; html?: string };

test("a completed project keeps its figures, says it is completed, and stops asking", async ({ page }) => {
  await page.goto("/en/projects-and-proposals/zz-completed-project");
  const box = page.getByTestId("funding-detail");
  await expect(box).toContainText("TSh 300,000"); // collected, verified only
  await expect(box).toContainText("This project is completed");
  await expect(page.getByTestId("give-funds-open")).toHaveCount(0);
});

test("Give Us Funds opens a window (no page change), validates, emails TDSP, and thanks the supporter by email", async ({ page, request }, info) => {
  const email = `mfadhili.${info.project.name}@example.com`;
  const before = ((await (await request.get(`${FAKE}/mails`)).json()) as Mail[]).length;
  await page.goto("/en/projects-and-proposals/zz-funded-project", { waitUntil: "networkidle" });
  await page.getByTestId("give-funds-open").click();
  const dlg = page.getByTestId("give-funds-dialog");
  await expect(dlg).toBeVisible();
  await expect(page).toHaveURL(/\/en\/projects-and-proposals\/zz-funded-project$/); // still on the project page
  await expect(dlg).toContainText("Synthetic Funding Project");
  const box = await dlg.boundingBox();
  const vp = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1); // fits the screen at every width

  await dlg.getByRole("button", { name: "Send my details" }).click(); // empty: refused before anything is sent
  await expect(dlg.getByText("Please enter your name.")).toBeVisible();
  await expect(dlg.getByText("Please enter your mobile number.")).toBeVisible();
  await dlg.getByLabel(/Your name/).fill("Asha <b>Mussa</b>");
  await dlg.getByLabel(/^Email/).fill(email);
  await dlg.getByLabel(/Mobile number/).fill("12345");
  await dlg.getByRole("button", { name: "Send my details" }).click();
  await expect(dlg.getByText("Enter nine digits after +255.")).toBeVisible();
  await dlg.getByLabel(/Mobile number/).fill("0712345678");
  await page.waitForTimeout(1800); // a window used within 1.5 seconds of opening is refused as a program
  await dlg.getByRole("button", { name: "Send my details" }).click();
  await expect(dlg.getByText("Thank you. We have your details.")).toBeVisible();

  const mine = ((await (await request.get(`${FAKE}/mails`)).json()) as Mail[]).slice(before).filter((m) => m.replyTo === email || m.to === email);
  const toTdsp = mine.find((m) => m.replyTo === email)!;
  expect(toTdsp.text).toContain("Synthetic Funding Project (zz-funded-project)");
  expect(toTdsp.text).toContain("+255712345678"); // normalised: leading 0 dropped, prefix added
  expect(toTdsp.text).toContain(email);
  expect(toTdsp.html ?? "").not.toContain("<b>Mussa</b>"); // typed text is shown as text, never as markup
  const thanks = mine.find((m) => m.to === email)!;
  expect(thanks.subject).toBe("Thank you for submitting your details - TDSP");
  expect(thanks.text).toContain("Thank you for submitting");
  expect(thanks.text).toContain("Nothing has been paid");
  expect(thanks.text).not.toContain("Mussa"); // fixed wording: nothing the visitor typed goes back out
});

test("Give Us Funds window in Kiswahili: thank-you email is in Kiswahili", async ({ page, request }, info) => {
  const email = `mfadhili.sw.${info.project.name}@example.com`;
  const before = ((await (await request.get(`${FAKE}/mails`)).json()) as Mail[]).length;
  await page.goto("/sw/miradi-na-andiko/zz-funded-project", { waitUntil: "networkidle" });
  await page.getByTestId("give-funds-open").click();
  const dlg = page.getByTestId("give-funds-dialog");
  await dlg.getByLabel(/Jina lako/).fill("Juma Test");
  await dlg.getByLabel(/^Barua pepe/).fill(email);
  await dlg.getByLabel(/Namba ya simu/).fill("712345679");
  await page.waitForTimeout(1800);
  await dlg.getByRole("button", { name: "Tuma taarifa zangu" }).click();
  await expect(dlg.getByText("Asante. Tumepokea taarifa zako.")).toBeVisible();
  const thanks = ((await (await request.get(`${FAKE}/mails`)).json()) as Mail[]).slice(before).find((m) => m.to === email)!;
  expect(thanks.subject).toBe("Asante kwa kutuma taarifa zako - TDSP");
});

test("the window closes with Escape and the Close button", async ({ page }) => {
  await page.goto("/en/projects-and-proposals/zz-funded-project", { waitUntil: "networkidle" });
  await page.getByTestId("give-funds-open").click();
  await expect(page.getByTestId("give-funds-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("give-funds-dialog")).toBeHidden();
  await page.getByTestId("give-funds-open").click();
  await page.getByTestId("give-funds-dialog").getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByTestId("give-funds-dialog")).toBeHidden();
});

test("the contact page still accepts ?project= for a published project", async ({ page }) => {
  await page.goto("/en/contact?project=zz-funded-project");
  await expect(page.getByTestId("contact-project")).toContainText("Synthetic Funding Project");
});

test("an unknown, unpublished or malformed project in the link is ignored", async ({ page }) => {
  for (const slug of ["zz-does-not-exist", "UPPER_case%20bad", "../../etc"]) {
    await page.goto(`/sw/mawasiliano?project=${slug}`);
    await expect(page.getByTestId("contact-project")).toHaveCount(0);
    await expect(page.locator("select").first()).toHaveValue("");
  }
  await page.goto("/sw/mawasiliano?project=zz-funded-project"); // Kiswahili route works too
  await expect(page.getByTestId("contact-project")).toContainText("Mradi wa Majaribio wa Ufadhili");
});

test("staff: the Funding page is in the sidebar; a person with no funding power gets nothing from it", async ({ page }) => {
  await signIn(page, "staffapps@example.com"); // staff role, no funding permission
  await page.goto("/en/staff/funding");
  await expect(page.locator("main").getByRole("alert")).toBeVisible(); // the database refused; nothing is listed
  await expect(page.locator("main")).not.toContainText("Synthetic Funding Project");
});

test("staff: one person records a payment, it stays 'waiting', cannot be verified by the same person, and counts once another verifies", async ({ page, browser }, info) => {
  const donor = `Mfadhili Rekodi ${k(info)}`;
  await signIn(page, "fundrec@example.com");
  await page.goto("/sw/staff/funding");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uchangiaji");
  await rowOf(page, `Mradi wa Majaribio wa Kuandika ${k(info)}`).getByRole("button", { name: "Fungua" }).click();
  // Validation messages come before any request.
  await page.getByRole("button", { name: "Rekodi malipo" }).filter({ visible: true }).click();
  await expect(page.getByText("Weka jina la mchangiaji.").filter({ visible: true })).toBeVisible();
  await page.getByLabel("Jina la mchangiaji (wafanyakazi tu)").filter({ visible: true }).fill(donor);
  await page.getByLabel("Kiasi kilichopokelewa (TSh)").filter({ visible: true }).fill("0");
  await page.getByRole("button", { name: "Rekodi malipo" }).filter({ visible: true }).click();
  await expect(page.getByText("Weka kiasi kamili kinachozidi 0.").filter({ visible: true })).toBeVisible();
  await page.getByLabel("Kiasi kilichopokelewa (TSh)").filter({ visible: true }).fill("5,000");
  await page.getByRole("button", { name: "Rekodi malipo" }).filter({ visible: true }).click();
  await expect(page.getByText(/Malipo yamerekodiwa/).filter({ visible: true })).toBeVisible();

  // It waits: the public figure did not move.
  await page.goto(`/en/projects-and-proposals/zz-write-${k(info)}`);
  await expect(page.getByTestId("funding-detail")).toContainText("0 verified contributions"); // nothing verified on this project yet

  // The recorder cannot decide it.
  await page.goto("/sw/staff/funding");
  await rowOf(page, donor).getByRole("button", { name: "Fungua" }).click();
  await expect(page.getByTestId("own-record").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thibitisha", exact: true }).filter({ visible: true })).toBeDisabled();

  // A different person verifies it, after a confirmation.
  const other = await browser.newContext(info.project.use);
  const p2 = await other.newPage();
  await signIn(p2, "fundver@example.com");
  await p2.goto("/sw/staff/funding");
  await rowOf(p2, donor).getByRole("button", { name: "Fungua" }).click();
  await expect(p2.getByRole("button", { name: "Thibitisha", exact: true }).filter({ visible: true })).toBeEnabled();
  await p2.getByRole("button", { name: "Thibitisha", exact: true }).filter({ visible: true }).click();
  await p2.getByRole("button", { name: "Ndiyo, endelea" }).click();
  await expect(p2.getByText("Imehifadhiwa.").filter({ visible: true })).toBeVisible();
  await other.close();

  await page.goto(`/en/projects-and-proposals/zz-write-${k(info)}`);
  await expect(page.getByTestId("funding-detail")).toContainText(/[1-9]\d* verified contribution/); // now at least one counts
});

test("staff: rejecting needs a reason; a staff page has no horizontal overflow", async ({ page }, info) => {
  const donor = `Mfadhili Kataa ${k(info)}`;
  await signIn(page, "fundrec@example.com");
  await page.goto("/sw/staff/funding");
  expect(await noOverflow(page)).toBe(true);
  await rowOf(page, `Mradi wa Majaribio wa Kuandika ${k(info)}`).getByRole("button", { name: "Fungua" }).click();
  await page.getByLabel("Jina la mchangiaji (wafanyakazi tu)").filter({ visible: true }).fill(donor);
  await page.getByLabel("Kiasi kilichopokelewa (TSh)").filter({ visible: true }).fill("7000");
  await page.getByRole("button", { name: "Rekodi malipo" }).filter({ visible: true }).click();
  await expect(page.getByText(/Malipo yamerekodiwa/).filter({ visible: true })).toBeVisible();
  const other = await page.context().browser()!.newContext(info.project.use);
  const p2 = await other.newPage();
  await signIn(p2, "fundver@example.com");
  await p2.goto("/sw/staff/funding");
  await rowOf(p2, donor).getByRole("button", { name: "Fungua" }).click();
  await p2.getByRole("button", { name: "Kataa" }).filter({ visible: true }).click();
  await expect(p2.getByText("Andika sababu kwanza.").filter({ visible: true })).toBeVisible();
  await p2.getByLabel("Sababu (inahitajika kukataa au kubatilisha)").filter({ visible: true }).fill("Haipo kwenye taarifa ya benki");
  await p2.getByRole("button", { name: "Kataa" }).filter({ visible: true }).click();
  await expect(p2.getByText("Imehifadhiwa.").filter({ visible: true })).toBeVisible();
  await other.close();
});

test("staff: settings are saved only after the database accepts them", async ({ page }, info) => {
  await signIn(page, "fundrec@example.com");
  await page.goto("/en/staff/funding");
  await rowOf(page, "Synthetic Paused Project").getByRole("button", { name: "Open" }).click();
  await page.getByLabel("Funding target (TSh)").filter({ visible: true }).fill("abc");
  await page.getByRole("button", { name: "Save funding settings" }).filter({ visible: true }).click();
  await expect(page.getByText("Enter a whole amount above 0, or leave it empty.").filter({ visible: true })).toBeVisible();
  await page.getByLabel("Funding target (TSh)").filter({ visible: true }).fill("500000"); // same figure: shared fake state stays stable
  await page.getByLabel("Funding deadline (optional)").filter({ visible: true }).fill(`2027-0${k(info)}-15`);
  await page.getByRole("button", { name: "Save funding settings" }).filter({ visible: true }).click();
  await expect(page.getByText("Funding settings saved.").filter({ visible: true })).toBeVisible();
});
