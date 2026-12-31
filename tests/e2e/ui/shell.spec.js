// Shared header and sidebar: one implementation on every authenticated page.
import { test, expect, AUTH_PAGES, openPage } from "./support/fixtures.js";

test.describe("Shared header", () => {
  for (const url of AUTH_PAGES) {
    test(`renders one canonical header and sidebar on ${url}`, async ({ page }) => {
      await openPage(page, url);
      await expect(page.locator("#glass-header")).toHaveCount(1);
      await expect(page.locator("#glass-sidebar")).toHaveCount(1);
      // Legacy page chrome must not be left on screen
      await expect(page.locator(".main .sidebar:visible, body > .app-header:visible, .dashboard-topbar:visible, .apr-bottom-nav:visible")).toHaveCount(0);
      // Header and floating dock: navigation toggle, search, notifications, account menu
      await expect(page.locator("#glass-header .glass-menu-toggle")).toBeVisible();
      await expect(page.locator("#hs-input")).toBeVisible();
      await expect(page.locator(".centric-floating-dock").getByRole("button", { name: /^Notifications/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /^Account menu/ })).toBeVisible();
      // Header never covers the start of the page content
      const overlap = await page.evaluate(() => {
        const header = document.getElementById("glass-header").getBoundingClientRect();
        const first = [...document.querySelectorAll(".main > *")].find(el => el.getBoundingClientRect().height > 0);
        return first ? first.getBoundingClientRect().top - header.bottom : 0;
      });
      expect(overlap).toBeGreaterThanOrEqual(0);
      expect(page.pageErrors).toEqual([]);
    });
  }

  test("floating dock provides icon-only actions and contact details", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    const dock = page.locator(".centric-floating-dock");
    await expect(dock).toBeVisible();
    for (const name of ["Home", "Contact", "Notifications", "Search"]) {
      await expect(dock.locator(`[aria-label="${name}"]`)).toBeVisible();
    }
    await expect(dock.locator('.theme-toggle')).toHaveAttribute('aria-label', /^Switch to (light|dark) mode$/);
    await dock.locator('[aria-label="Contact"]').click();
    const contact = page.locator("#centric-contact-dialog");
    await expect(contact).toBeVisible();
    await expect(contact.getByRole("heading", { name: "Contact & about" })).toBeVisible();
    await expect(contact.getByText("Auto Parts & Repairs")).toBeVisible();
    await expect(contact.getByText(/Auto parts sales, vehicle repairs and workshop management/)).toBeVisible();
    await contact.locator("[data-contact-close]").click();
    await expect(contact).toBeHidden();

    await dock.locator('[aria-label="Search"]').click();
    await expect(page.locator("#hs-input")).toBeFocused();
  });

  test("shows the current page as context", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    await expect(page.locator("#glass-header .glass-page-context strong")).toHaveText("Job Cards");
  });

  test("account menu opens below its button, stays on screen and closes with Escape", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    const button = page.getByRole("button", { name: /^Account menu/ });
    await button.click();
    const menu = page.locator("#glass-profile-menu");
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const boxes = await page.evaluate(() => {
      const b = document.querySelector(".glass-profile").getBoundingClientRect();
      const m = document.getElementById("glass-profile-menu").getBoundingClientRect();
      return { buttonBottom: b.bottom, buttonRight: b.right, top: m.top, right: m.right, left: m.left, bottom: m.bottom, vw: innerWidth, vh: innerHeight };
    });
    expect(boxes.top).toBeGreaterThanOrEqual(boxes.buttonBottom);
    expect(Math.abs(boxes.right - boxes.buttonRight)).toBeLessThanOrEqual(2);
    expect(boxes.left).toBeGreaterThanOrEqual(0);
    expect(boxes.bottom).toBeLessThanOrEqual(boxes.vh);
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("account menu supports arrow keys", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    await page.getByRole("button", { name: /^Account menu/ }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Settings" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Settings" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /^Account menu/ })).toBeFocused();
  });

  test("notifications panel opens above the floating dock", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    const bell = page.locator(".centric-floating-dock").getByRole("button", { name: /^Notifications/ });
    await bell.click();
    const panel = page.locator("#global-notif-panel");
    await expect(panel).toBeVisible();
    await expect(bell).toHaveAttribute("aria-expanded", "true");
    const boxes = await page.evaluate(() => {
      const b = document.querySelector(".centric-floating-dock [data-open-notifications]").getBoundingClientRect();
      const p = document.getElementById("global-notif-panel").getBoundingClientRect();
      return { buttonTop: b.top, bottom: p.bottom, left: p.left, right: p.right, vw: innerWidth };
    });
    expect(boxes.bottom).toBeLessThanOrEqual(boxes.buttonTop);
    expect(boxes.left).toBeGreaterThanOrEqual(0);
    expect(boxes.right).toBeLessThanOrEqual(boxes.vw);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });
});

test.describe("Shared sidebar", () => {
  test("marks the active page and opens its group", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    const active = page.locator('#glass-sidebar [aria-current="page"]');
    await expect(active).toHaveCount(1);
    await expect(active).toHaveAttribute("aria-label", "Job Cards");
  });

  test("collapses to an icon rail with accessible names and tooltips, and remembers it", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    const toggle = page.locator("#glass-header .glass-menu-toggle");
    await toggle.click();
    await expect(page.locator("body")).toHaveClass(/glass-sidebar-collapsed/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await page.waitForTimeout(300);
    const width = await page.evaluate(() => document.getElementById("glass-sidebar").getBoundingClientRect().width);
    expect(width).toBeLessThanOrEqual(80);
    // Labels are hidden visually but still name the links
    const link = page.getByRole("link", { name: "Customers" });
    await expect(link).toBeVisible();
    await link.focus();
    await expect(page.locator(".glass-tooltip")).toHaveText("Customers");
    await expect(page.locator(".glass-tooltip")).toBeVisible();
    // Active page indicator survives in the rail
    await expect(page.locator('#glass-sidebar [aria-current="page"]')).toHaveCount(1);
    // Preference persists across navigation
    await page.reload();
    await page.locator("#glass-header").waitFor();
    await expect(page.locator("body")).toHaveClass(/glass-sidebar-collapsed/);
    await page.locator("#glass-header .glass-menu-toggle").click();
    await expect(page.locator("body")).not.toHaveClass(/glass-sidebar-collapsed/);
  });

  test("scrolls on its own when the navigation is taller than the screen", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 600 });
    await openPage(page, "pages/settings.html");
    
    const nav = await page.evaluate(() => {
      const n = document.querySelector(".glass-sidebar-nav");
      return { overflowY: getComputedStyle(n).overflowY, scrollable: n.scrollHeight > n.clientHeight };
    });
    expect(nav.overflowY).toBe("auto");
    expect(nav.scrollable).toBe(true);
  });
});

test.describe("Mobile navigation drawer", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens over the page, locks scrolling, traps focus and closes with Escape", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    const sidebar = page.locator("#glass-sidebar");
    await expect(sidebar).toBeHidden();
    const toggle = page.locator("#glass-header .glass-menu-toggle");
    await toggle.click();
    await expect(sidebar).toBeVisible();
    await expect(page.locator(".glass-sidebar-backdrop")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(overflow).toBe("hidden");
    await page.waitForTimeout(100);
    const focusInside = await page.evaluate(() => document.getElementById("glass-sidebar").contains(document.activeElement));
    expect(focusInside).toBe(true);
    for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
    const stillInside = await page.evaluate(() => document.getElementById("glass-sidebar").contains(document.activeElement));
    expect(stillInside).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sidebar).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test("closes when the backdrop is tapped and after choosing a page", async ({ page }) => {
    await openPage(page, "pages/customers.html");
    await page.locator("#glass-header .glass-menu-toggle").click();
    await page.locator(".glass-sidebar-backdrop").click({ position: { x: 370, y: 400 } });
    await expect(page.locator("#glass-sidebar")).toBeHidden();
    await page.locator("#glass-header .glass-menu-toggle").click();
    await Promise.all([page.waitForURL(/repairs/), page.getByRole("link", { name: "Job Cards" }).click()]);
    await page.locator("#glass-header").waitFor();
    await expect(page.locator("body")).not.toHaveClass(/glass-drawer-open/);
  });
});
