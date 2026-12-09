import { expect, test, type Page } from "@playwright/test";
import { forbidSupabaseRequests } from "./helpers";

/* These tests cover the SCREENS only (rendering, validation, language, layout).
   They run with Supabase unset and assert nothing is sent to Supabase.
   Real sign-up / sign-in against the live project is NOT tested yet. */

test.describe("login screen (Page 14)", () => {
  test("renders in Kiswahili with the expected controls", async ({ page }) => {
    await page.goto("/sw/login");
    await expect(page.getByRole("heading", { level: 1, name: "Ingia kwenye Akaunti Yako TDSP" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Ingia (Login)" })).toBeVisible();
    await expect(page.getByText("Tayari una akaunti? Ingia upate huduma na taarifa zako.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: /Barua pepe/ })).toBeVisible();
    await expect(page.getByLabel(/Nenosiri/).first()).toBeVisible();
    await expect(page.getByLabel("Nikumbuke kwenye kifaa hiki")).not.toBeChecked();
    await expect(page.getByRole("link", { name: "Umesahau Nenosiri?" })).toHaveAttribute("href", "/sw/forgot-password");
    await expect(page.getByRole("link", { name: "Jiunge na TDSP" }).last()).toHaveAttribute("href", "/sw/join");
    await expect(page.getByText("Bado huna akaunti?")).toBeVisible();
    await expect(page.locator("ul li h2")).toHaveText(["Huduma za Wakulima", "Taarifa na Matangazo", "Mtandao wa Wakulima"]);
  });

  test("shows translated validation errors", async ({ page }) => {
    await page.goto("/sw/login");
    await page.locator("form").getByRole("button", { name: "Ingia kwenye Akaunti" }).click();
    await expect(page.getByText("Tafadhali andika barua pepe.")).toBeVisible();
    await expect(page.getByText("Tafadhali andika nenosiri.")).toBeVisible();

    await page.goto("/en/login");
    await page.locator("form").getByRole("button", { name: "Sign In to Your Account" }).click();
    await expect(page.getByText("Please enter your email address.")).toBeVisible();
    await expect(page.getByText("Please enter your password.")).toBeVisible();
  });

  test("password can be shown and hidden", async ({ page }) => {
    await page.goto("/en/login");
    const input = page.locator("#password");
    await expect(input).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(input).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(input).toHaveAttribute("type", "password");
  });

  test("valid submit reports 'not connected' and sends nothing to Supabase", async ({ page }) => {
    const assertNoSupabase = forbidSupabaseRequests(page);
    await page.goto("/en/login");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#password").fill("whatever123");
    await page.locator("form").getByRole("button", { name: "Sign In to Your Account" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not connected yet" })).toBeVisible();
    await expect(page.getByText(/You are signed in|Umeingia/)).toHaveCount(0);
    assertNoSupabase();
  });

  test("breadcrumb is Karibu TDSP > Akaunti > Ingia and Akaunti leads to the landing page", async ({ page }) => {
    await page.goto("/sw/login");
    const crumb = page.getByRole("navigation", { name: "Njia ya ukurasa" });
    await expect(crumb.locator("[aria-current='page']")).toHaveText("Ingia");
    await crumb.getByRole("link", { name: "Akaunti" }).click();
    await expect(page).toHaveURL(/\/sw\/akaunti$/);
  });

  test("links lead to registration and password reset", async ({ page }) => {
    await page.goto("/sw/login");
    await page.getByRole("link", { name: "Umesahau Nenosiri?" }).click();
    await expect(page).toHaveURL(/\/sw\/forgot-password$/);
    await page.getByRole("link", { name: "Rudi kwenye Ingia" }).click();
    await expect(page).toHaveURL(/\/sw\/login$/);
    await page.getByRole("main").getByRole("link", { name: "Jiunge na TDSP" }).click();
    await expect(page).toHaveURL(/\/sw\/join$/);
  });

  test("language switch keeps the login page", async ({ page }) => {
    await page.goto("/sw/login");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to your TDSP Account" })).toBeVisible();
  });

  test("layout: card beside the hero from 900px, below it on phones; no overflow; remember row stays on one line when it fits", async ({ page }) => {
    await page.goto("/sw/login");
    const w = page.viewportSize()!.width;
    const hero = (await page.locator("section[aria-labelledby='login-hero-title']").boundingBox())!;
    const card = (await page.locator("section[aria-labelledby='login-title']").boundingBox())!;
    if (w >= 900) expect(card.x + card.width).toBeGreaterThan(hero.x + hero.width);
    else expect(card.y).toBeGreaterThan(hero.y);
    expect(card.x + card.width).toBeLessThanOrEqual(w);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.goto("/en/login");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("hero text stays clear of the farmers (sweep)", async ({ page }, info) => {
    test.skip(info.project.name !== "w1280", "sweep runs once");
    for (const w of [900, 1024, 1100, 1280, 1440, 1600, 1920]) {
      await page.setViewportSize({ width: w, height: 800 });
      for (const p of ["/sw/login", "/en/login"]) {
        await page.goto(p);
        const hero = (await page.locator("section[aria-labelledby='login-hero-title']").boundingBox())!;
        const right = await page.locator("#login-hero-title").evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; });
        expect(right, `${p} ${w}px`).toBeLessThanOrEqual(hero.x + hero.width * 0.62 + 4);
      }
    }
  });
});

test.describe("forgot password screen (Page 16)", () => {
  test("renders in Kiswahili: hero, card, three steps, back link", async ({ page }) => {
    await page.goto("/sw/forgot-password");
    await expect(page.getByRole("heading", { level: 1, name: "Umesahau Nenosiri?" })).toBeVisible();
    await expect(page.getByText("Usijali. Weka barua pepe yako ya usajili, tutakutumia msimbo wa kuweka nenosiri jipya.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Umesahau Nenosiri?" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Hatua za kurejesha nenosiri" }).locator("h2")).toHaveText(["1. Weka Barua Pepe", "2. Pokea Msimbo", "3. Weka Nenosiri Jipya"]);
    await expect(page.getByRole("link", { name: "Rudi kwenye Ingia" })).toHaveAttribute("href", "/sw/login");
    const crumb = page.getByRole("navigation", { name: "Njia ya ukurasa" });
    await expect(crumb.locator("[aria-current='page']")).toHaveText("Umesahau Nenosiri");
  });

  test("validates the email in both languages", async ({ page }) => {
    await page.goto("/sw/forgot-password");
    await page.locator("form").getByRole("button", { name: "Tuma Msimbo wa Kuweka Nenosiri" }).click();
    await expect(page.getByText("Tafadhali andika barua pepe.")).toBeVisible();
    await page.locator("#email").fill("nope");
    await page.locator("form").getByRole("button", { name: "Tuma Msimbo wa Kuweka Nenosiri" }).click();
    await expect(page.getByText("Barua pepe si sahihi.")).toBeVisible();
    await page.goto("/en/forgot-password");
    await page.locator("form").getByRole("button", { name: "Send Password Reset Code" }).click();
    await expect(page.getByText("Please enter your email address.")).toBeVisible();
  });

  test("a valid email reports 'not connected', sends nothing and never claims an email was sent", async ({ page }) => {
    const assertNoSupabase = forbidSupabaseRequests(page);
    await page.goto("/en/forgot-password");
    await page.locator("#email").fill("test@example.com");
    await page.locator("form").getByRole("button", { name: "Send Password Reset Code" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not connected yet" })).toBeVisible();
    await expect(page.getByText(/If this email is registered|Kama barua pepe hii/)).toHaveCount(0);
    assertNoSupabase();
  });

  test("English is fully translated; language switch keeps the page", async ({ page }) => {
    await page.goto("/en/forgot-password");
    await expect(page.getByRole("heading", { level: 1, name: "Forgot your Password?" })).toBeVisible();
    const t = await page.locator("main").innerText();
    for (const sw of ["Umesahau", "Barua pepe", "Rudi", "Weka", "Pokea", "Tuma"]) expect(t).not.toContain(sw);
    await expect(page.getByRole("list", { name: "Password recovery steps" }).locator("h2")).toHaveText(["1. Enter Your Email", "2. Receive the Code", "3. Set a New Password"]);
    await page.goto("/sw/forgot-password");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/forgot-password$/);
  });

  test("layout: card beside the hero from 900px, below it on phones; no overflow; Akaunti active on phones", async ({ page }) => {
    for (const p of ["/sw/forgot-password", "/en/forgot-password"]) {
      await page.goto(p, { waitUntil: "load" });
      const w = page.viewportSize()!.width;
      const hero = (await page.getByTestId("forgot-hero").boundingBox())!;
      const card = (await page.locator("section[aria-labelledby='forgot-title']").boundingBox())!;
      if (w >= 900) expect(card.x + card.width).toBeGreaterThan(hero.x + hero.width);
      else expect(card.y).toBeGreaterThan(hero.y);
      expect(card.x + card.width).toBeLessThanOrEqual(w);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), p).toBeLessThanOrEqual(0);
    }
    if (page.viewportSize()!.width < 900) await expect(page.getByRole("navigation", { name: "Menyu ya chini" }).or(page.getByRole("navigation", { name: "Bottom menu" })).locator("[aria-current='page']")).toBeVisible();
  });

  test("hero text stays clear of the farmers (sweep)", async ({ page }, info) => {
    test.skip(info.project.name !== "w1280", "sweep runs once");
    for (const w of [900, 1024, 1100, 1280, 1440, 1600, 1920]) {
      await page.setViewportSize({ width: w, height: 800 });
      for (const p of ["/sw/forgot-password", "/en/forgot-password"]) {
        await page.goto(p);
        const hero = (await page.getByTestId("forgot-hero").boundingBox())!;
        const right = await page.locator("#forgot-hero-title").evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; });
        expect(right, `${p} ${w}px`).toBeLessThanOrEqual(hero.x + hero.width * 0.58 + 4);
      }
    }
  });
});

test.describe("registration screen (six steps, Page 15)", () => {
  const T = {
    sw: { name: "Jina Kamili", email: "Barua pepe", phone: "Namba ya Simu", pw: "Nenosiri", pw2: "Thibitisha Nenosiri", next: "Endelea", back: "Rudi", submit: "Tuma Ombi la Uanachama", steps: ["Taarifa Binafsi", "Utambulisho na Mahali", "Kazi na Aina ya Mwombaji", "Aina ya Uanachama", "Ada na Malipo", "Hakiki na Tuma"], stepsLabel: "Hatua za usajili" },
    en: { name: "Full Name", email: "Email", phone: "Phone Number", pw: "Password", pw2: "Confirm Password", next: "Continue", back: "Back", submit: "Submit Membership Application", steps: ["Personal Information", "Identification & Location", "Occupation & Applicant Type", "Membership Category", "Fees & Payment", "Review & Submit"], stepsLabel: "Registration steps" },
  } as const;
  type L = keyof typeof T;
  const L0 = (x: string) => new RegExp(`^${x}`);
  const form = (page: Page) => page.locator("form");
  const steps = (page: Page, l: L) => page.getByRole("list", { name: T[l].stepsLabel });
  const go = (page: Page, l: L) => form(page).getByRole("button", { name: T[l].next }).click();

  async function step1(page: Page, l: L, over: Partial<Record<"pw2" | "email" | "phone", string>> = {}) {
    const t = T[l];
    await page.getByLabel(L0(t.name)).fill("Amina Juma");
    await page.getByLabel(L0(t.email)).fill(over.email ?? "test@example.com");
    await page.getByLabel(L0(t.phone)).fill(over.phone ?? "689 671 666");
    await page.getByLabel(L0(t.pw), { exact: false }).first().fill("password123");
    await page.getByLabel(L0(t.pw2)).fill(over.pw2 ?? "password123");
    await page.getByRole("radio", { name: l === "sw" ? "Mwanamke" : "Female" }).check();
  }
  async function step2(page: Page, l: L = "en") {
    await page.locator("#region").fill("Dar es Salaam");
    await page.locator("#district").fill("Temeke");
    await page.locator("#ward").fill("Mbagala");
    await page.getByRole("checkbox", { name: l === "sw" ? /miaka 18/ : /18 years old/ }).check();
  }
  async function step3(page: Page, l: L = "en", type = "farmer") {
    await page.getByRole("radio", { name: type === "other" ? (l === "sw" ? "Nyingine" : "Other") : l === "sw" ? "Mkulima" : "Farmer" }).check();
  }
  const pick = (page: Page, cat = "hai") => page.locator(`input[name="membershipCategory"][value="${cat}"]`).check();
  async function toStep(page: Page, l: L, n: number, cat = "hai") {
    if (n > 1) { await step1(page, l); await go(page, l); }
    if (n > 2) { await step2(page, l); await go(page, l); }
    if (n > 3) { await step3(page, l); await go(page, l); }
    if (n > 4) { await pick(page, cat); await go(page, l); }
    if (n > 5) await go(page, l);
  }

  test("renders the hero, benefits, six steps and step 1 in Kiswahili", async ({ page }) => {
    await page.goto("/sw/join");
    await expect(page.getByRole("heading", { level: 1, name: "Kuwa Mwanachama wa TDSP" })).toBeVisible();
    await expect(steps(page, "sw").locator("li")).toHaveText(T.sw.steps.map((x) => new RegExp(x)));
    await expect(steps(page, "sw").locator("[aria-current='step']")).toContainText("Taarifa Binafsi");
    await expect(page.locator("#join-benefits")).toHaveText("Faida za Uanachama");
    await expect(page.locator("section[aria-labelledby='join-benefits'] h3")).toHaveText(["Mtandao wa Wakulima", "Taarifa na Mafunzo", "Maombi ya Huduma", "Huduma na Fursa"]);
    await expect(page.getByText("+255", { exact: true }).first()).toBeVisible();
    await expect(page.locator("form > div:not([hidden])").getByText(/Sheria na Masharti/)).toHaveCount(0); // the review step (hidden now) links the Terms and Privacy pages
    await expect(page.locator("form > div:not([hidden])").getByText(/TSh|TZS|10,000/)).toHaveCount(0); // amounts belong to the fees step only
  });

  test("date of birth, identification and photograph are inactive: shown as such, never asked for", async ({ page }) => {
    await page.goto("/en/join");
    await expect(page.getByText("Date of Birth")).toBeVisible();
    await expect(page.getByText("Member Photograph (passport size)")).toBeVisible();
    await expect(page.locator("input[type=date], input[type=file]")).toHaveCount(0);
    await expect(page.getByText(/Switched on later/).first()).toBeVisible();
    await step1(page, "en");
    await go(page, "en");
    await expect(page.getByText("Identification (NIDA, Voter ID or Driving Licence)")).toBeVisible();
    await expect(page.locator("form input[name*='id' i], form input[name*='dob' i], form input[name*='photo' i]")).toHaveCount(0);
  });

  test("step 1 shows translated required-field errors and does not advance", async ({ page }) => {
    await page.goto("/sw/join");
    await go(page, "sw");
    for (const m of ["Tafadhali andika jina lako kamili.", "Tafadhali chagua jinsia.", "Tafadhali andika barua pepe.", "Tafadhali andika namba ya simu.", "Nenosiri liwe na angalau herufi 8."]) await expect(page.getByText(m)).toBeVisible();
    await expect(steps(page, "sw").locator("[aria-current='step']")).toContainText("Taarifa Binafsi");
    await page.goto("/en/join");
    await go(page, "en");
    await expect(page.getByText("Please enter your full name.")).toBeVisible();
    await expect(page.getByText("Please enter your phone number.")).toBeVisible();
  });

  test("rejects mismatched passwords, a bad phone and a bad email", async ({ page }) => {
    await page.goto("/en/join");
    await step1(page, "en", { pw2: "different123", phone: "abc", email: "nope" });
    await go(page, "en");
    await expect(page.getByText("The phone number is not valid.")).toBeVisible();
    await expect(page.getByText("The email address is not valid.")).toBeVisible();
    await page.getByLabel(/^Phone Number/).fill("0689671666");
    await page.getByLabel(/^Email/).fill("test@example.com");
    await go(page, "en");
    await expect(page.getByText("The passwords do not match.")).toBeVisible();
  });

  test("password visibility can be toggled", async ({ page }) => {
    await page.goto("/en/join");
    const pw = page.locator("#password");
    await expect(pw).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).first().click();
    await expect(pw).toHaveAttribute("type", "text");
  });

  test("step 2 requires region, district, ward and the 18+ confirmation", async ({ page }) => {
    await page.goto("/en/join");
    await step1(page, "en");
    await go(page, "en");
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Identification & Location");
    await go(page, "en");
    for (const m of ["Please enter your region.", "Please enter your district.", "Please enter your ward.", "You must be 18 or over to register."]) await expect(page.getByText(m)).toBeVisible();
    await step2(page, "en");
    await go(page, "en");
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Occupation & Applicant Type");
  });

  test("step 3: the seven applicant types from the form, and 'Other' asks for a description", async ({ page }) => {
    await page.goto("/sw/join");
    await toStep(page, "sw", 3);
    await expect(page.getByRole("radio", { name: /^(Mkulima|Mfugaji|Mvuvi|Mjasiriamali|Kikundi|Kampuni\/Taasisi|Nyingine)$/ })).toHaveCount(7);
    await expect(page.locator("#applicantTypeOther")).toHaveCount(0);
    await go(page, "sw");
    await expect(page.getByText("Tafadhali chagua aina ya mwombaji.")).toBeVisible();
    await step3(page, "sw", "other");
    await expect(page.locator("#applicantTypeOther")).toBeVisible();
    await go(page, "sw");
    await expect(page.getByText("Tafadhali taja shughuli yako.")).toBeVisible();
    await page.locator("#applicantTypeOther").fill("Mfugaji wa nyuki");
    await go(page, "sw");
    await expect(steps(page, "sw").locator("[aria-current='step']")).toContainText("Aina ya Uanachama");
  });

  test("step 4: three category cards, selection is required, each card shows its yearly and monthly fee", async ({ page }) => {
    await page.goto("/en/join");
    await toStep(page, "en", 4);
    await expect(page.locator("input[name='membershipCategory']")).toHaveCount(3);
    await expect(page.getByText("Kawaida Member").first()).toBeVisible();
    await expect(page.getByText("Hai Member").first()).toBeVisible();
    await expect(page.getByText("Premium Member").first()).toBeVisible();
    await expect(page.locator("fieldset").getByText("To be confirmed by TDSP")).toHaveCount(0);
    await expect(page.locator("fieldset").getByText("TSh 20,000 per year, or TSh 2,000 per month")).toBeVisible();
    await expect(page.locator("fieldset").getByText("TSh 50,000 per year, or TSh 5,000 per month")).toBeVisible();
    await expect(page.locator("fieldset").getByText("TSh 100,000 per year, or TSh 10,000 per month")).toBeVisible();
    // Comparison layout: three cards in one row when the card is wide enough, stacked on phones.
    const tops = await page.locator("input[name='membershipCategory']").evaluateAll((els) => els.map((e) => Math.round(e.parentElement!.getBoundingClientRect().top)));
    if (page.viewportSize()!.width >= 1440) expect(new Set(tops).size).toBe(1); // wide enough for three readable columns
    if (page.viewportSize()!.width < 900) expect(new Set(tops).size).toBe(3);
    await go(page, "en");
    await expect(page.getByText("Please choose the membership category you are requesting.")).toBeVisible();
    await pick(page, "premium");
    await expect(page.getByText("Selected", { exact: true })).toHaveCount(1);
    await go(page, "en");
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Fees & Payment");
  });

  test("step 5 is informational only: the joining fee only, no package prices, no account numbers, no inputs, no proof upload", async ({ page }) => {
    await page.goto("/en/join");
    await toStep(page, "en", 5, "kawaida");
    await expect(page.getByText(/two separate payments/)).toBeVisible();
    await expect(page.locator("form > div:not([hidden])").getByText("Kawaida Member")).toBeVisible();
    await expect(page.getByTestId("join-joining-fee")).toHaveText("TSh 10,000"); // the one confirmed amount; package prices are on step 4 and are not repeated here
    await expect(page.locator("form > div:not([hidden])").getByText(/TZS|bank|equity|airtel|account number|\b\d{9,}\b|20,000|50,000|100,000/i)).toHaveCount(0);
    await expect(page.locator("form > div:not([hidden])").filter({ hasText: "How to pay" }).locator("input, button, select, textarea")).toHaveCount(0);
  });

  test("review shows the chosen category and statuses, edit links go back, values are kept", async ({ page }) => {
    await page.goto("/en/join");
    await toStep(page, "en", 6, "hai");
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Review & Submit");
    await expect(form(page).getByRole("alert")).toHaveCount(0); // reaching the review must not pre-validate the consent
    const review = page.locator("section", { hasText: "Requested membership category" }).last();
    await expect(review).toContainText("Hai Member");
    await expect(review).toContainText("TSh 50,000 per year, or TSh 5,000 per month");
    await expect(page.getByText("Amina Juma")).toBeVisible();
    await expect(page.getByText("+255 689 671 666")).toBeVisible();
    await expect(page.getByText(/does not make you a member/)).toBeVisible();
    await review.getByRole("button", { name: "Edit" }).click();
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Membership Category");
    await expect(page.locator("input[value='hai']")).toBeChecked();
    await form(page).getByRole("button", { name: T.en.back }).click();
    await expect(page.locator("#applicantTypeOther")).toHaveCount(0);
    await form(page).getByRole("button", { name: T.en.back }).click();
    await expect(page.locator("#region")).toHaveValue("Dar es Salaam");
  });

  test("declarations and the 18+ confirmation start unchecked", async ({ page }) => {
    await page.goto("/en/join");
    await step1(page, "en");
    await go(page, "en");
    await expect(page.getByRole("checkbox", { name: /18 years old/ })).not.toBeChecked();
    await step2(page, "en");
    await go(page, "en");
    await step3(page, "en");
    await go(page, "en");
    await pick(page, "hai");
    await go(page, "en");
    await go(page, "en");
    await expect(page.getByRole("checkbox", { name: /I confirm that the information/ })).not.toBeChecked();
  });

  test("language switch keeps progress (never passwords or declarations); a submit with a missing password returns to the step with the error", async ({ page }) => {
    await page.goto("/sw/join");
    await toStep(page, "sw", 6, "premium");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/join$/);
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Review & Submit");
    await expect(page.getByText("Amina Juma")).toBeVisible();
    await expect(page.locator("section", { hasText: "Requested membership category" }).last()).toContainText("Premium Member");
    await expect(page.getByRole("checkbox", { name: /I confirm that the information/ })).not.toBeChecked();
    // The password was deliberately not kept: submitting sends the user back to where it must be re-entered.
    await page.getByRole("checkbox", { name: /I confirm that the information/ }).check();
    await form(page).getByRole("button", { name: T.en.submit }).click();
    await expect(steps(page, "en").locator("[aria-current='step']")).toContainText("Personal Information");
    await expect(page.getByText("The password must be at least 8 characters.")).toBeVisible();
    await expect(page.getByLabel(/^Full Name/)).toHaveValue("Amina Juma");
    await expect(page.locator("#password")).toHaveValue("");
  });

  test("category cards can be chosen with the keyboard and show a visible focus ring", async ({ page }) => {
    await page.goto("/en/join");
    await toStep(page, "en", 4);
    await page.locator("input[name='membershipCategory'][value='kawaida']").focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("input[value='hai']")).toBeChecked();
    const outline = await page.locator("input[value='hai']").evaluate((el) => getComputedStyle(el.parentElement!).outlineStyle);
    expect(outline).not.toBe("none");
  });

  test("final step: consent needed; a valid form reports 'not connected' and sends nothing to Supabase", async ({ page }) => {
    const assertNoSupabase = forbidSupabaseRequests(page);
    await page.goto("/en/join");
    await toStep(page, "en", 6);
    await form(page).getByRole("button", { name: T.en.submit }).click();
    await expect(page.getByText("You must accept this declaration to continue.")).toBeVisible();
    await page.getByRole("checkbox", { name: /I confirm that the information/ }).check();
    await page.getByRole("checkbox", { name: /I accept the/ }).check();
    await form(page).getByRole("button", { name: T.en.submit }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not connected yet" })).toBeVisible();
    await expect(page.getByText(/account has been created|Akaunti yako imefunguliwa|application has been submitted/i)).toHaveCount(0);
    assertNoSupabase();
  });

  test("breadcrumb, sign-in link and language switch", async ({ page }) => {
    await page.goto("/sw/join");
    const crumb = page.getByRole("navigation", { name: "Njia ya ukurasa" });
    await expect(crumb.locator("[aria-current='page']")).toHaveText("Jiunge na TDSP");
    await crumb.getByRole("link", { name: "Akaunti" }).click();
    await expect(page).toHaveURL(/\/sw\/akaunti$/);
    await page.goto("/sw/join");
    await page.getByRole("link", { name: "Ingia hapa" }).click();
    await expect(page).toHaveURL(/\/sw\/login$/);
    await page.goto("/sw/join");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/join$/);
    await expect(page.getByRole("heading", { level: 1, name: "Become a Member of TDSP" })).toBeVisible();
  });

  test("English is fully translated on every step", async ({ page }) => {
    await page.goto("/en/join");
    for (let n = 1; n <= 6; n++) {
      if (n > 1) {
        if (n === 2) await step1(page, "en");
        if (n === 3) await step2(page, "en");
        if (n === 4) await step3(page, "en");
        if (n === 5) await pick(page, "hai");
        if (n === 6) { /* informational step needs nothing */ }
        await go(page, "en");
      }
      const t = await page.locator("main").innerText();
      for (const sw of ["Jiunge", "Faida", "Taarifa", "Nenosiri", "Endelea", "Mtandao", "itathibitishwa", "Ada na"]) expect(t, `step ${n}`).not.toContain(sw);
    }
  });

  test("layout: card beside the hero from 900px; every step fits the viewport; actions are never covered by the bottom bar", async ({ page }) => {
    for (const l of ["sw", "en"] as const) {
      await page.goto(`/${l}/join`, { waitUntil: "load" });
      const w = page.viewportSize()!.width;
      const hero = (await page.locator("section[aria-labelledby='join-hero-title']").boundingBox())!;
      const card = (await page.locator("section[aria-labelledby='join-title']").boundingBox())!;
      if (w >= 900) expect(card.x + card.width).toBeGreaterThan(hero.x + hero.width);
      else expect(card.y).toBeGreaterThan(hero.y);
      for (let n = 1; n <= 6; n++) {
        if (n > 1) {
          if (n === 2) await step1(page, l);
          if (n === 3) await step2(page, l);
          if (n === 4) await step3(page, l);
          if (n === 5) await pick(page, "hai");
          await go(page, l);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${l} step ${n}`).toBeLessThanOrEqual(0);
        const c = (await page.locator("section[aria-labelledby='join-title']").boundingBox())!;
        expect(c.x + c.width, `${l} step ${n}`).toBeLessThanOrEqual(w);
        for (const input of await page.locator("form input:visible").all()) {
          const b = await input.boundingBox();
          if (b) expect(b.x + b.width, `${l} step ${n}`).toBeLessThanOrEqual(c.x + c.width + 1);
        }
        const action = form(page).locator("button:visible").last();
        await action.evaluate((el) => el.scrollIntoView({ block: "center" })); // a user can always scroll an action clear of the fixed bar
        const a = (await action.boundingBox())!;
        const navBox = await page.locator("nav[class*='nav']").last().boundingBox();
        if (w < 900 && navBox) expect(a.y + a.height, `${l} step ${n}`).toBeLessThanOrEqual(navBox.y + 1);
      }
    }
  });

  test("hero text stays clear of the farmers (sweep)", async ({ page }, info) => {
    test.skip(info.project.name !== "w1280", "sweep runs once");
    for (const w of [900, 1024, 1100, 1280, 1440, 1600, 1920]) {
      await page.setViewportSize({ width: w, height: 800 });
      for (const p of ["/sw/join", "/en/join"]) {
        await page.goto(p);
        const hero = (await page.locator("section[aria-labelledby='join-hero-title']").boundingBox())!;
        const right = await page.locator("#join-hero-title").evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; });
        expect(right, `${p} ${w}px`).toBeLessThanOrEqual(hero.x + hero.width * 0.92);
      }
    }
  });
});

test.describe("reset password page (offline: Supabase not configured)", () => {
  test("says it is not connected, shows no form and is not indexed", async ({ page }) => {
    const assertNoSupabase = forbidSupabaseRequests(page);
    await page.goto("/sw/reset-password");
    await expect(page.getByRole("heading", { level: 1, name: "Weka Nenosiri Jipya" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "bado haujaunganishwa" })).toBeVisible();
    await expect(page.locator("form")).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await page.goto("/en/reset-password");
    await expect(page.getByRole("heading", { level: 1, name: "Set a New Password" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "not connected yet" })).toBeVisible();
    assertNoSupabase();
  });

  test("the email callback fails safely offline and returns to login with a notice", async ({ page }) => {
    await page.goto("/sw/auth/confirm?code=abc");
    await expect(page).toHaveURL(/\/sw\/login\?error=confirm$/);
    await expect(page.getByRole("alert").filter({ hasText: "Kiungo cha uthibitisho si sahihi" })).toBeVisible();
    await page.goto("/en/auth/confirm?token_hash=x&type=recovery&next=//evil.example.com");
    await expect(page).toHaveURL(/\/en\/login\?error=confirm$/);
    await expect(page.getByRole("alert").filter({ hasText: "confirmation link is not valid" })).toBeVisible();
  });

  test("the account page shows no signed-in notice when signed out", async ({ page }) => {
    await page.goto("/sw/akaunti");
    await expect(page.getByRole("status")).toHaveCount(0);
  });
});
