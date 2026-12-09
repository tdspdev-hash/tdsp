import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Agent (Wakala) screens against the LOCAL stand-in. This proves what the app asks for and shows. It does NOT prove
// the real SQL: the 50-person lock, concurrency, RLS and grants must be tested on DEV after migration 0021.
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/\/sw\/(member\/dashboard|akaunti|staff)/);
}
const n = (info: TestInfo) => ({ phone: 1, tablet: 2, desktop: 3 })[info.project.name as "phone"];
const person = (id: number) => `00000000-0000-4000-8000-0000000b${String(id).padStart(4, "0")}`;
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("only an appointed agent can open the agent area", async ({ page }) => {
  await page.goto("/sw/agent/dashboard");
  await expect(page).toHaveURL(/\/sw\/login$/);
  await signIn(page, "applicant@example.com");
  expect((await page.goto("/sw/agent/dashboard"))?.status()).toBe(404);
  expect((await page.goto("/sw/agent/register"))?.status()).toBe(404);
});

test("dashboard shows capacity and only this agent's people; another agent's person is a 404", async ({ page }, info) => {
  const k = n(info);
  const other = (k % 3) + 1;
  await signIn(page, `agent${k}@example.com`);
  await page.getByRole("link", { name: "Fungua dashibodi ya Wakala" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashibodi ya Wakala");
  await expect(page.locator("main")).toContainText("Nafasi zilizobaki");
  await expect(page.locator("main")).toContainText(`Mtu ${k} Mwanachama`);
  await expect(page.locator("main")).not.toContainText(`Mtu ${other} Mwanachama`);
  expect(await noOverflow(page)).toBe(true);
  expect((await page.goto(`/sw/agent/people/${person(other)}/dashboard`))?.status()).toBe(404);
  expect((await page.goto(`/sw/agent/people/${person(other)}/profile`))?.status()).toBe(404);
  expect((await page.goto("/sw/agent/people/not-an-id/dashboard"))?.status()).toBe(404);
});

test("assisted view: the member dashboard with a banner, its links stay on the person, and a way back", async ({ page }, info) => {
  const k = n(info);
  const base = `/sw/agent/people/${person(k)}`;
  await signIn(page, `agent${k}@example.com`);
  await page.goto(`${base}/dashboard`);
  await expect(page.getByRole("note")).toContainText(`Mtu ${k} Mwanachama`);
  await expect(page.locator("main")).toContainText(`TDSP/02${k}0/2026`);
  await expect(page.locator("main")).toContainText(`Arifa ya mtu ${k}`);
  expect(await page.locator('main a[href^="/sw/member/"]').count()).toBe(0); // never the agent's own member pages
  expect(await noOverflow(page)).toBe(true);
  for (const section of ["profile", "membership", "service-requests", "markets", "training", "documents", "notifications"]) {
    await page.goto(`${base}/${section}`);
    await expect(page.getByRole("heading", { level: 1 }), section).toBeVisible();
    await expect(page.getByRole("note"), section).toBeVisible();
    expect(await noOverflow(page), section).toBe(true);
  }
  expect((await page.goto(`${base}/settings`))?.status()).toBe(404);
  await page.goto(`${base}/dashboard`);
  await page.getByRole("link", { name: "Rudi kwenye dashibodi ya Wakala" }).click();
  await expect(page).toHaveURL(/\/sw\/agent\/dashboard$/);
});

test("registering a person: no password or invented email, then they appear in the list", async ({ page, request }, info) => {
  const k = n(info);
  await signIn(page, `agent${k}@example.com`);
  await page.goto("/sw/agent/register");
  await expect(page.locator("#password")).toHaveCount(0);
  await page.locator("#fullName").fill(`Mpya ${k} Majaribio`);
  await page.getByRole("radio", { name: "Mwanamke" }).check();
  await page.locator("#dateOfBirth").fill("1990-05-05");
  await page.locator("#phone").fill(`7550000${k}${k}`);
  await page.locator("#photo").setInputFiles({ name: "p.png", mimeType: "image/png", buffer: PNG });
  await page.locator('input[name="idType"]').first().check();
  await page.locator("#idNumber").fill(`TEST-0000${k}`);
  await page.locator("#region").fill("Dodoma");
  await page.locator("#district").fill("Chamwino");
  await page.locator("#ward").fill("Buigiri");
  await page.locator('input[name="adult"]').check();
  await page.locator('input[name="applicantType"]').first().check();
  await page.locator('input[name="membershipCategory"]').first().check();
  await page.getByRole("button", { name: "Sajili", exact: true }).click();
  await expect(page.getByText("Thibitisha ridhaa ya mtu huyu kwanza.").first()).toBeVisible(); // consent is required
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button", { name: "Sajili", exact: true }).click();
  await expect(page.getByText("Ombi la uanachama limetumwa.")).toBeVisible();
  const log = (await (await request.get("http://127.0.0.1:54999/log")).json()) as { table: string; body?: { email: string | null; phone: string | null; hasPassword: boolean } }[];
  const made = log.filter((x) => x.table === "auth/admin/create-user" && x.body?.phone === `+2557550000${k}${k}`);
  expect(made).toHaveLength(1);
  expect(made[0].body).toMatchObject({ email: null, hasPassword: false });
  await page.goto("/sw/agent/dashboard");
  await expect(page.locator("main")).toContainText(`Mpya ${k} Majaribio`);
});

test("an application that was not sent can be sent from the person's page; profile saves; a request is made for them", async ({ page }, info) => {
  const k = n(info);
  await signIn(page, `agent${k}@example.com`);
  await page.goto(`/sw/agent/people/${person(10 + k)}/dashboard`);
  await expect(page.locator("main")).toContainText("Ombi halijatumwa");
  const send = page.getByRole("form", { name: "Tuma ombi la uanachama" });
  await send.locator("select").selectOption("farmer");
  await send.getByRole("checkbox").check();
  await send.getByRole("button", { name: "Tuma ombi" }).click();
  await expect(page.locator("main")).toContainText("Linasubiri uamuzi");

  await page.goto(`/sw/agent/people/${person(k)}/profile`);
  await expect(page.locator("#pf-phone")).toHaveAttribute("readonly", "");
  await page.locator("#pf-ward").fill("Mpya");
  await page.getByRole("button", { name: /Hifadhi/ }).click();
  await expect(page.getByRole("status").or(page.getByRole("alert")).filter({ hasText: /hifadhiwa/i })).toBeVisible();

  await page.goto(`/sw/agent/people/${person(k)}/service-requests`);
  await page.getByRole("button", { name: "Omba Huduma Mpya" }).click();
  await page.locator("#rq-f-type").selectOption("training");
  await page.locator("#rq-f-subject").fill("Mafunzo ya mtu huyu");
  await page.getByRole("dialog").getByRole("button", { name: /Tuma/ }).click();
  await expect(page.getByRole("dialog")).toContainText("SRV/");
});

test("at 50 people registration is blocked; a suspended agent sees no people", async ({ page }) => {
  await signIn(page, "agentfull@example.com");
  await page.goto("/sw/agent/dashboard");
  await expect(page.getByText("Umefikia kikomo cha watu 50.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sajili Mtu Mpya" })).toBeDisabled();
  await page.goto("/sw/agent/register");
  await expect(page.getByText("Umefikia kikomo cha watu 50.")).toBeVisible();
  await page.context().clearCookies();
  await signIn(page, "agentsusp@example.com");
  await page.goto("/sw/agent/dashboard");
  await expect(page.locator("main")).toContainText("imesimamishwa");
  await expect(page.locator("main table, main ul[aria-label]")).toHaveCount(0);
  await page.goto("/sw/agent/register");
  await expect(page.locator("form")).toHaveCount(0);
  expect((await page.goto(`/sw/agent/people/${person(100)}/dashboard`))?.status()).toBe(404);
});

test("admin sees agents and who is full; English works", async ({ page }) => {
  await signIn(page, "staff@example.com");
  await page.goto("/sw/staff/agents");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mawakala");
  await expect(page.locator("main")).toContainText("50 / 50 · Amefikia kikomo");
  expect(await noOverflow(page)).toBe(true);
  await page.goto("/en/staff/agents");
  await expect(page.locator("main")).toContainText("Appoint a new agent");
});
