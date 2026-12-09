import { expect, test } from "@playwright/test";
import { clickNav } from "./helpers";

test("English is the default language for a new visitor", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: "English", exact: true }).first()).toHaveAttribute("aria-current", "true");
});

test("an invalid saved language falls back to English; explicit /sw stays Kiswahili", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "tdsp-lang", value: "fr", url: baseURL! }]);
  await page.goto("/about");
  await expect(page).toHaveURL(/\/en\/about$/);
  await page.goto("/sw/about");
  await expect(page).toHaveURL(/\/sw\/about$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "sw");
});

test("English is listed before Kiswahili in the switcher", async ({ page }) => {
  await page.goto("/en");
  const names = await page.locator("[role=group] a[hreflang]").evaluateAll((els) => els.map((e) => e.textContent?.trim()));
  expect(names.slice(0, 2)).toEqual(["English", "Kiswahili"]);
});

test("explicit Kiswahili choice survives a refresh and a bare visit", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: "Kiswahili", exact: true }).first().click();
  await expect(page).toHaveURL(/\/sw$/);
  await page.reload();
  await expect(page).toHaveURL(/\/sw$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sw$/);
});

test("switching to English translates the page", async ({ page }) => {
  await page.goto("/sw/about");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/about$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "About TDSP" })).toBeVisible();
  await expect(page.getByRole("link", { name: "English" })).toHaveAttribute("aria-current", "true");
});

test("language choice persists across navigation and new visits", async ({ page }) => {
  await page.goto("/sw");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);

  // Navigate inside the app: language stays English.
  await clickNav(page, "en", "about");
  await expect(page).toHaveURL(/\/en\/about$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // A later visit to the bare site address returns to English.
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);

  // Switching back to Kiswahili is remembered too.
  await page.getByRole("link", { name: "Kiswahili" }).click();
  await expect(page).toHaveURL(/\/sw$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sw$/);
});

test("language switch keeps the current page", async ({ page }) => {
  await page.goto("/en/contact");
  await page.getByRole("link", { name: "Kiswahili" }).click();
  await expect(page).toHaveURL(/\/sw\/mawasiliano$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mawasiliano" })).toBeVisible();
});
