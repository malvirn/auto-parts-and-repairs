import { test, expect } from "@playwright/test";

test.describe("Password recovery", () => {
  test("verifies a recovery OTP and updates the password", async ({ page }) => {
    await page.goto("/pages/reset-password.html?token_hash=valid-test-token&type=recovery");
    await expect(page.locator("#reset-form")).toBeVisible();
    await expect(page.locator("#reset-message")).toContainText("Reset link verified");

    await page.locator("#new-password").fill("NewSecurePass123");
    await page.locator("#confirm-password").fill("NewSecurePass123");
    await page.locator("#reset-submit").click();

    await expect.poll(() => page.evaluate(() => window.__stubAuthCalls.map(call => call.method))).toEqual([
      "verifyOtp", "updateUser", "signOut",
    ]);
    await expect(page).toHaveURL(/login\.html\?password=updated/);
    await expect(page.locator("#login-message")).toContainText("password has been updated");
  });

  test("accepts recovery links containing access and refresh tokens", async ({ page }) => {
    await page.goto("/pages/reset-password.html#access_token=access-test&refresh_token=refresh-test&type=recovery");
    await expect(page.locator("#reset-form")).toBeVisible();
    await expect(page.locator("#reset-message")).toContainText("Reset link verified");
    await expect.poll(() => page.evaluate(() => window.__stubAuthCalls[0]?.method)).toBe("setSession");
  });

  test("rejects expired recovery tokens", async ({ page }) => {
    await page.addInitScript(() => { window.__stubFailOtp = true; });
    await page.goto("/pages/reset-password.html?token_hash=expired-test-token&type=recovery");
    await expect(page.locator("#reset-form")).toBeHidden();
    await expect(page.locator("#reset-message")).toContainText(/invalid or has expired/i);
  });

  test("requires matching passwords before submitting", async ({ page }) => {
    await page.goto("/pages/reset-password.html?token_hash=valid-test-token&type=recovery");
    await expect(page.locator("#reset-form")).toBeVisible();
    await page.locator("#new-password").fill("NewSecurePass123");
    await page.locator("#confirm-password").fill("DifferentSecurePass123");
    await page.locator("#reset-submit").click();
    await expect(page.locator("#reset-message")).toContainText("passwords do not match");
    await expect.poll(() => page.evaluate(() => window.__stubAuthCalls.map(call => call.method))).toEqual(["verifyOtp"]);
  });
});
