// Modal layering and keyboard behaviour. Modals are opened the way the page
// scripts open them (removing .hidden); closing uses the page's own buttons.
import { test, expect, openPage, showModal } from "./support/fixtures.js";

const MODALS = [
  ["pages/suppliers.html", "supplier-modal"],
  ["pages/shop.html", "edit-part-modal"],
  ["pages/receipts.html", "invoice-payment-modal"],
  ["pages/repairs.html", "edit-job-modal"],
  ["pages/repairs.html", "close-job-modal"],
  ["pages/ledger.html", "entry-modal"],
  ["pages/payables.html", "payment-modal"],
  ["pages/fixed-assets.html", "dispose-modal"],
  ["pages/landed-cost.html", "shipment-modal"],
  ["pages/quotations.html", "quote-edit-modal"],
];

async function topAt(page, x, y, id) {
  return page.evaluate(([px, py, modalId]) => {
    const el = document.elementFromPoint(px, py);
    if (!el) return "none";
    if (document.getElementById(modalId).contains(el)) return "modal";
    if (el.closest("#glass-sidebar")) return "sidebar";
    if (el.closest("#glass-header")) return "header";
    return "page";
  }, [x, y, id]);
}

test.describe("Modal layering", () => {
  for (const [url, id] of MODALS) {
    test(`${id} covers the sidebar and header on ${url}`, async ({ page }) => {
      await openPage(page, url);
      await showModal(page, id);
      expect(await topAt(page, 100, 300, id)).toBe("modal");
      expect(await topAt(page, 700, 40, id)).toBe("modal");
      const box = await page.evaluate(modalId => {
        const dialog = document.getElementById(modalId).querySelector(".modal, [role='dialog']") || document.getElementById(modalId).firstElementChild;
        const r = dialog.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight };
      }, id);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(box.vw + 1);
      expect(box.bottom).toBeLessThanOrEqual(box.vh + 1);
    });
  }

  test("uses the shared z-index scale", async ({ page }) => {
    await openPage(page, "pages/suppliers.html");
    await showModal(page, "supplier-modal");
    const z = await page.evaluate(() => ({
      header: getComputedStyle(document.getElementById("glass-header")).zIndex,
      sidebar: getComputedStyle(document.getElementById("glass-sidebar")).zIndex,
      modal: getComputedStyle(document.getElementById("supplier-modal")).zIndex,
      chrome: getComputedStyle(document.getElementById("glass-app-chrome")).zIndex,
    }));
    expect(z).toEqual({ header: "100", sidebar: "200", modal: "400", chrome: "auto" });
  });

  test("the mobile drawer never covers an open dialog", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, "pages/suppliers.html");
    await page.locator("#glass-header .glass-menu-toggle").click();
    await showModal(page, "supplier-modal");
    expect(await topAt(page, 60, 400, "supplier-modal")).toBe("modal");
  });
});

test.describe("Modal keyboard interaction", () => {
  test("focus moves in, Tab stays inside, Escape cancels and focus returns", async ({ page }) => {
    await openPage(page, "pages/suppliers.html");
    const trigger = page.locator("#hs-input");
    await trigger.focus();
    await showModal(page, "supplier-modal");
    await page.waitForTimeout(150);
    const inside = () => page.evaluate(() => document.getElementById("supplier-modal").contains(document.activeElement));
    expect(await inside()).toBe(true);
    await expect(page.locator("#supplier-modal [role='dialog'], #supplier-modal[role='dialog']").first()).toHaveAttribute("aria-modal", "true");
    for (let i = 0; i < 15; i++) await page.keyboard.press("Tab");
    expect(await inside()).toBe(true);
    await page.keyboard.press("Shift+Tab");
    expect(await inside()).toBe(true);
    // The page behind cannot scroll, and the shell is inert
    const state = await page.evaluate(() => ({ overflow: getComputedStyle(document.documentElement).overflow, inert: document.getElementById("glass-app-chrome").inert }));
    expect(state).toEqual({ overflow: "hidden", inert: true });
    await page.keyboard.press("Escape");
    await expect(page.locator("#supplier-modal")).toHaveClass(/hidden/);
    await expect(trigger).toBeFocused();
    const after = await page.evaluate(() => ({ overflow: getComputedStyle(document.documentElement).overflow, inert: document.getElementById("glass-app-chrome").inert }));
    expect(after.inert).toBe(false);
    expect(after.overflow).not.toBe("hidden");
  });

  test("Escape never presses a destructive or saving action", async ({ page }) => {
    await openPage(page, "pages/receipts.html");
    let voided = false;
    await page.exposeFunction("markVoided", () => { voided = true; });
    await page.evaluate(() => document.getElementById("receipt-void-confirm")?.addEventListener("click", () => window.markVoided(), true));
    await showModal(page, "receipt-void-modal");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    expect(voided).toBe(false);
  });

  test("long dialogs scroll inside and keep their actions reachable on phones", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openPage(page, "pages/suppliers.html");
    await showModal(page, "supplier-modal");
    const layout = await page.evaluate(() => {
      const modal = document.querySelector("#supplier-modal > .modal");
      const actions = modal.querySelector(".modal-actions");
      const m = modal.getBoundingClientRect(); const a = actions.getBoundingClientRect();
      return { overflowY: getComputedStyle(modal).overflowY, fitsWidth: m.width <= innerWidth, bottom: m.bottom, vh: innerHeight, actionsVisible: a.bottom <= innerHeight + 1 && a.top >= m.top };
    });
    expect(layout.overflowY).toBe("auto");
    expect(layout.fitsWidth).toBe(true);
    expect(layout.bottom).toBeLessThanOrEqual(layout.vh + 1);
    expect(layout.actionsVisible).toBe(true);
  });
});
