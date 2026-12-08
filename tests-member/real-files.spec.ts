import { expect, test } from "@playwright/test";

// Real client files in local design mode. Runs only with TDSP_DEMO_REAL_FILES=1 (the default demo server lists invented rows).
test.skip(process.env.TDSP_DEMO_REAL_FILES !== "1", "needs TDSP_DEMO_REAL_FILES=1");
test.use({ baseURL: "http://localhost:3404" });

test("members see real files; a signed-out visitor cannot fetch one", async ({ page, request }) => {
  const anon = await request.get("/en/member/documents/file/katiba", { maxRedirects: 0 });
  expect([307, 308, 404]).toContain(anon.status());
  await page.goto("/sw/login");
  await page.locator("#email").fill("tdspdev+hai@gmail.com");
  await page.locator("#password").fill("synthetic-pass-1");
  await page.locator("form").getByRole("button", { name: /Ingia/ }).click();
  await page.waitForURL(/member\/dashboard$/);
  await page.goto("/en/member/documents");
  await expect(page.getByText("TDSP Constitution").first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/TIN|national ID/i);
  const res = await page.request.get("/en/member/documents/file/katiba");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
  expect((await res.body()).subarray(0, 4).toString()).toBe("%PDF");
  expect((await page.request.get("/en/member/documents/file/does-not-exist")).status()).toBe(404);
  await page.screenshot({ path: "docs/ui-ux-audit/members-dashboard/documents/real-files-desktop.png" });
});
