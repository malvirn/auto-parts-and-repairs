// Phase 2: the high-traffic modules. Each block checks layout and feedback
// states; data comes from the seeded stub, never from live records.
import { test, expect, openPage, seed } from "./support/fixtures.js";

const now = new Date().toISOString();

test.describe("Dashboard", () => {
  test("shows live operations first, formats money and clears loading placeholders", async ({ page }) => {
    await seed(page, { rows: {
      repair_jobs: [
        { id: "j1", status: "Ready for Pickup", total_cost: 12500.5, parts_cost: 2000, labour_cost: 10500.5, created_at: now, completed_at: now, technician_id: "t1" },
        { id: "j2", status: "Received", total_cost: 0, parts_cost: 0, labour_cost: 0, created_at: now, completed_at: null, technician_id: null },
      ],
      technician_directory: [{ id: "t1", full_name: "Tendai M", department: "Mechanics", is_active: true }],
    } });
    await openPage(page, "index.html");
    const first = page.locator(".dash-content > .page-section").first();
    await expect(first.locator("h2")).toHaveText(/Daily Operations/);
    await expect(page.locator(".stat-card--skeleton")).toHaveCount(0);
    await expect(page.locator(".dash-content [aria-busy]")).toHaveCount(0);
    await expect(page.locator("#summary-cards .stat-card__value").first()).toHaveText("$12,500.50");
    await expect(page.locator("#operations-cards .stat-card__value").first()).toHaveText("1");
    await expect(page.locator("#mechanic-leaderboard .leaderboard-row")).toHaveCount(1);
    expect(page.pageErrors).toEqual([]);
  });

  test("charts are responsive, themed and say when there is nothing to plot", async ({ page }) => {
    await openPage(page, "index.html");
    const charts = await page.evaluate(() => (window.__charts || []).map(c => ({ type: c.type, keep: c.options.maintainAspectRatio, responsive: c.options.responsive })));
    expect(charts).toEqual([{ type: "line", keep: false, responsive: true }, { type: "bar", keep: false, responsive: true }]);
    await expect(page.locator("#revenue-chart").locator("xpath=..").locator(".empty-state")).toHaveText(/No completed repair billings/);
    const height = await page.evaluate(() => document.querySelector(".chart-box").getBoundingClientRect().height);
    expect(height).toBeGreaterThanOrEqual(190);
  });

  test("a failed load shows an error message instead of empty cards", async ({ page }) => {
    await seed(page, { fail: ["repair_jobs"] });
    await openPage(page, "index.html");
    await expect(page.locator("#operations-cards .empty-state--error")).toHaveText(/could not be loaded/);
    await expect(page.locator(".stat-card--skeleton")).toHaveCount(0);
  });
});
