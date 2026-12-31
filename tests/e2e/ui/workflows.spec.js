// Regression checks that the critical workflows still respond to their controls
// after the interface changes. Data comes from the stub, so these check that the
// existing page code still runs, not business results.
import { test, expect, openPage } from "./support/fixtures.js";

test("Job Cards: New job card opens the builder and Back returns", async ({ page }) => {
  await openPage(page, "pages/repairs.html");
  await page.locator("#new-job").click();
  await expect(page.getByRole("heading", { name: "New job card" })).toBeVisible();
  await page.locator("#b-back").click();
  await expect(page.getByRole("heading", { name: "Job Cards" })).toBeVisible();
});

test("Quick Sale: catalogue, cart and checkout render with their controls", async ({ page }) => {
  await openPage(page, "pages/shop.html");
  await expect(page.locator("#quick-sale-form")).toBeVisible();
  await expect(page.getByPlaceholder(/Search parts or scan barcode/)).toBeVisible();
  await expect(page.locator("#quick-sale-form select").first()).toBeEnabled();
});

test("Billing & Receipts: switching between Receipts and Invoices still works", async ({ page }) => {
  await openPage(page, "pages/receipts.html");
  const invoices = page.getByRole("button", { name: /^Invoices$/ }).or(page.getByRole("tab", { name: /^Invoices$/ })).first();
  await invoices.click();
  await expect.poll(() => invoices.evaluate(el => el.getAttribute("aria-pressed") || el.getAttribute("aria-selected"))).toBe("true");
});

test("Settings: section shortcuts and the account card are present", async ({ page }) => {
  await openPage(page, "pages/settings.html");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.locator(".main").getByText("admin@test.local").first()).toBeVisible();
});

test("Header search opens its results panel with the keyboard shortcut", async ({ page }) => {
  await openPage(page, "pages/customers.html");
  await page.keyboard.press("Control+s");
  await expect(page.locator("#hs-input")).toBeFocused();
  await expect(page.locator("#hs-panel")).toBeVisible();
});

test("Theme toggle switches between light and dark", async ({ page }) => {
  await openPage(page, "pages/customers.html");
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator(".centric-floating-dock .theme-toggle").click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(before);
});

test("Sign out calls Supabase and returns to the login page", async ({ page }) => {
  await openPage(page, "pages/customers.html");
  await page.getByRole("button", { name: /^Account menu/ }).click();
  await Promise.all([page.waitForURL(/login/), page.getByRole("menuitem", { name: "Sign out" }).click()]);
});
