import { expect, test, type Page } from "@playwright/test";

// Ajira member module with DEMO data (TDSP_DEMO_JOBS on the demo server, port 3404). Synthetic members; nothing is sent or stored.
test.use({ baseURL: "http://localhost:3404" });
async function signIn(page: Page, email: string) {
  await page.goto("/sw/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await expect(page).toHaveURL(/member\/dashboard$/);
}

test("saved jobs: bookmark in Tafuta Ajira appears in Kazi Nilizohifadhi and can be removed", async ({ page }) => {
  await signIn(page, "tdspdev+premium@gmail.com");
  await page.goto("/sw/member/jobs/saved");
  await expect(page.getByText("Hujahifadhi kazi yoyote")).toBeVisible();
  await page.goto("/sw/member/jobs");
  await page.getByRole("button", { name: /^Hifadhi/ }).first().click();
  await page.goto("/sw/member/jobs/saved");
  await expect(page.getByTestId("saved-count")).toContainText("1");
  await page.getByRole("button", { name: /^Imehifadhiwa/ }).first().click();
  await expect(page.getByTestId("saved-count")).toContainText("0");
});

test("applications: filter by status and search; details are a demonstration, nothing was sent", async ({ page }) => {
  await signIn(page, "tdspdev+hai@gmail.com");
  await page.goto("/sw/member/jobs/applications");
  await expect(page.getByTestId("apps-total")).toContainText("4");
  await expect(page.getByRole("note").first()).toContainText("si halisi");
  await page.getByLabel("Hali ya ombi").selectOption("shortlisted");
  await expect(page.locator("li[data-status]")).toHaveCount(1);
  await page.getByLabel("Hali ya ombi").selectOption("all");
  await page.getByPlaceholder("Tafuta maombi").fill("zzzz");
  await expect(page.getByText("Hakuna maombi yanayolingana.")).toBeVisible();
  await page.getByPlaceholder("Tafuta maombi").fill("");
  await page.getByRole("button", { name: /Tazama Maelezo/ }).first().click();
  await expect(page.getByRole("note").nth(1)).toBeVisible();
});

