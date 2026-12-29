// Shared setup for the UI tests: a signed-in Super Admin with empty tables,
// no outside network, and helpers used across specs.
import { test as base, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const supabaseStub = fs.readFileSync(path.join(here, "supabase-stub.js"), "utf8");
const lucideStub = fs.readFileSync(path.join(here, "lucide-stub.js"), "utf8");
const chartStub = fs.readFileSync(path.join(here, "chart-stub.js"), "utf8");

export const AUTH_PAGES = [
  "index.html", "pages/accounting.html", "pages/cashbook.html", "pages/centric-intelligence.html",
  "pages/checklist.html", "pages/commissions.html", "pages/customers.html", "pages/financial-statements.html",
  "pages/fixed-assets.html", "pages/landed-cost.html", "pages/ledger.html", "pages/payables.html",
  "pages/quotations.html", "pages/receipts.html", "pages/repairs.html", "pages/settings.html",
  "pages/shop.html", "pages/suppliers.html", "pages/technicians.html",
];

// Errors that come from the stub having no business data, not from the interface.
export const DATA_ERRORS = [/exchange rate has not been set/i];

export async function prepareContext(context, { theme = "light" } = {}) {
  await context.route(/^https?:\/\/(?!localhost)/, route => route.fulfill({ status: 204, body: "" }));
  await context.route(/supabase-js|supabase\.js/, route => route.fulfill({ contentType: "text/javascript", body: supabaseStub }));
  await context.route(/lucide/, route => route.fulfill({ contentType: "text/javascript", body: lucideStub }));
  await context.route(/npm\/chart\.js/, route => route.fulfill({ contentType: "text/javascript", body: chartStub }));
  await context.addInitScript(mode => {
    try {
      localStorage.setItem("sb-test-auth-token", "1");
      if (!localStorage.getItem("apr-theme")) localStorage.setItem("apr-theme", mode);
    } catch (_) {}
  }, theme);
}

export const test = base.extend({
  page: async ({ page, context }, use) => {
    await prepareContext(context);
    const errors = [];
    page.on("pageerror", error => { if (!DATA_ERRORS.some(pattern => pattern.test(error.message))) errors.push(error.message); });
    page.pageErrors = errors;
    await use(page);
  },
});

export async function openPage(page, url) {
  await page.goto("/" + url);
  await page.locator("#glass-header").waitFor({ state: "visible" });
  await page.waitForFunction(() => document.documentElement.style.visibility !== "hidden");
  await page.waitForTimeout(300);
}

// Shows a page modal the same way the page scripts do (they toggle the .hidden class).
export async function showModal(page, id) {
  await page.evaluate(modalId => document.getElementById(modalId).classList.remove("hidden"), id);
  await page.waitForTimeout(120);
}

export { expect };

// Seeds the stubbed Supabase client before the page loads: table rows, failing tables, signed-in role.
export async function seed(page, { rows = {}, fail = [], role } = {}) {
  await page.addInitScript(([r, f, roleName]) => {
    window.__stubRows = r; window.__stubFail = f;
    if (roleName) window.__stubRole = roleName;
  }, [rows, fail, role || null]);
}
