// Responsive layout at the six reference widths, and design-token consistency.
import { test, expect, openPage } from "./support/fixtures.js";

const WIDTHS = [1440, 1366, 1024, 768, 390, 360];
const PAGES = ["index.html", "pages/repairs.html", "pages/receipts.html", "pages/shop.html", "pages/ledger.html", "pages/centric-intelligence.html", "pages/customers.html", "pages/quotations.html"];

test.describe("Responsive layout", () => {
  for (const width of WIDTHS) {
    test(`no overflow, header fits and content is clear of the shell at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
      for (const url of PAGES) {
        await openPage(page, url);
        const report = await page.evaluate(() => {
          const vw = innerWidth;
          const header = document.getElementById("glass-header").getBoundingClientRect();
          const headerItems = [...document.querySelectorAll("#glass-header > * , #glass-header .glass-header-actions > *")]
            .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden")
            .filter(el => { const r = el.getBoundingClientRect(); return r.left < header.left - 1 || r.right > header.right + 1; })
            .map(el => el.className);
          // Elements that run past the right edge without a scrolling parent to contain them
          const overflow = [];
          document.querySelectorAll(".main *").forEach(el => {
            const r = el.getBoundingClientRect();
            if (!r.width || r.right <= vw + 1 || getComputedStyle(el).visibility === "hidden") return;
            let p = el.parentElement, contained = false;
            while (p && p !== document.body) {
              const o = getComputedStyle(p).overflowX;
              if (["auto", "scroll", "hidden", "clip"].includes(o) && p.getBoundingClientRect().right <= vw + 1) { contained = true; break; }
              p = p.parentElement;
            }
            if (!contained) overflow.push(el.tagName + "." + el.className);
          });
          const main = document.querySelector(".main").getBoundingClientRect();
          const sidebar = document.getElementById("glass-sidebar");
          const sideVisible = getComputedStyle(sidebar).visibility !== "hidden";
          const side = sidebar.getBoundingClientRect();
          return { headerItems, overflow: overflow.slice(0, 5), mainLeft: main.left, sideRight: sideVisible ? side.right : 0, headerBottom: header.bottom, contentTop: parseFloat(getComputedStyle(document.querySelector(".main")).paddingTop) };
        });
        expect(report.headerItems, `${url} header items outside the header`).toEqual([]);
        expect(report.overflow, `${url} elements past the right edge`).toEqual([]);
        expect(report.mainLeft, `${url} content under the sidebar`).toBeGreaterThanOrEqual(report.sideRight);
        expect(report.contentTop, `${url} content under the header`).toBeGreaterThanOrEqual(report.headerBottom);
      }
    });
  }

  test("primary actions stay reachable on a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openPage(page, "pages/customers.html");
    await expect(page.locator("#glass-header .glass-job-action")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Account menu/ })).toBeVisible();
    await expect(page.locator(".centric-floating-dock .theme-toggle")).toBeVisible();
    await expect(page.locator(".centric-floating-dock [aria-label=\"Contact\"]")).toBeVisible();
    await expect(page.locator(".centric-floating-dock [aria-label=\"Notifications\"]")).toBeVisible();
    await page.getByRole("button", { name: /^Account menu/ }).click();
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  });
});

test.describe("Theme consistency", () => {
  test("light theme uses the Car Management System palette and one primary button style", async ({ page }) => {
    await openPage(page, "pages/suppliers.html");
    const tokens = await page.evaluate(() => {
      const cs = getComputedStyle(document.body);
      const primary = document.querySelector(".main .btn--primary");
      return {
        background: cs.getPropertyValue("--background").trim(), surface: cs.getPropertyValue("--surface").trim(),
        elevated: cs.getPropertyValue("--surface-2").trim(), accent: cs.getPropertyValue("--accent").trim(),
        text: cs.getPropertyValue("--text").trim(), muted: cs.getPropertyValue("--muted").trim(),
        primaryBg: primary && getComputedStyle(primary).backgroundColor,
      };
    });
    expect(tokens).toMatchObject({ background: "#f5f7f9", surface: "#ffffff", elevated: "#f7f8fa", accent: "#249b68", text: "#202a35", muted: "#6b7785" });
    expect(tokens.primaryBg).toBe("rgb(36, 155, 104)");
  });

  test("buttons and fields share heights and radius across modules", async ({ page }) => {
    const seen = { buttonRadius: new Set(), fieldRadius: new Set(), shortButtons: [], shortFields: [] };
    for (const url of ["pages/suppliers.html", "pages/receipts.html", "pages/repairs.html", "pages/customers.html", "pages/cashbook.html"]) {
      await openPage(page, url);
      const r = await page.evaluate(() => {
        const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
        const buttons = [...document.querySelectorAll(".main .btn")].filter(visible).filter(b => !b.matches(".btn-sm,.btn--sm,.btn-small"));
        const fields = [...document.querySelectorAll(".main input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]), .main select")].filter(visible)
          .filter(f => !f.closest(".pos-search,.search-box,.input-with-icon"));
        return {
          buttonRadius: [...new Set(buttons.map(b => getComputedStyle(b).borderRadius))],
          fieldRadius: [...new Set(fields.map(f => getComputedStyle(f).borderRadius))],
          shortButtons: buttons.filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim().slice(0, 30)),
          shortFields: fields.filter(f => f.getBoundingClientRect().height < 43.5).map(f => f.id || f.name || f.type),
        };
      });
      r.buttonRadius.forEach(v => seen.buttonRadius.add(v));
      r.fieldRadius.forEach(v => seen.fieldRadius.add(v));
      seen.shortButtons.push(...r.shortButtons.map(t => url + ": " + t));
      seen.shortFields.push(...r.shortFields.map(t => url + ": " + t));
    }
    expect([...seen.buttonRadius]).toEqual(["6px"]);
    expect([...seen.fieldRadius]).toEqual(["6px"]);
    expect(seen.shortButtons).toEqual([]);
    expect(seen.shortFields).toEqual([]);
  });

  test("keyboard focus is visible and uses the accent", async ({ page }) => {
    await openPage(page, "pages/suppliers.html");
    await page.locator(".main .btn").first().focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor }; });
    expect(outline.style).toBe("solid");
    expect(outline.width).toBe("2px");
    expect(outline.color).toBe("rgb(36, 155, 104)");
  });

  for (const scheme of ["light", "dark"]) {
    test.describe(`device prefers ${scheme}`, () => {
      test.use({ colorScheme: scheme });
      test("light theme is the default regardless of device preference", async ({ page, context }) => {
        // Runs after the fixture's own init script, so no saved choice exists.
        await context.addInitScript(() => localStorage.removeItem("apr-theme"));
        await openPage(page, "pages/customers.html");
        expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("light");
      });
    });
  }
});
