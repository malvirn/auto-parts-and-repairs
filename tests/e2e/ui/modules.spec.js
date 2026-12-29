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

const JOBS = [{"id": "j1", "job_number": 101, "status": "Received", "fault_reported": "Brakes squeal when stopping", "created_at": "2026-12-10T08:00:00Z", "customers": {"full_name": "Tendai Moyo", "customer_code": "C-0042"}, "vehicles": {"make": "Toyota", "model": "Hilux", "license_plate": "ABC 1234"}}, {"id": "j2", "job_number": 102, "status": "Processing", "fault_reported": "Engine service", "created_at": "2026-12-11T08:00:00Z", "customers": {"full_name": "Rudo K", "customer_code": "C-0050"}, "vehicles": {"make": "Honda", "model": "Fit", "license_plate": "XYZ 987"}}, {"id": "j3", "job_number": 103, "status": "Ready for Pickup", "fault_reported": "Aircon regas", "created_at": "2026-12-09T08:00:00Z", "customers": {"full_name": "Farai N"}, "vehicles": {"make": "Nissan", "model": "NP200", "license_plate": "KLM 555"}}];

test.describe("Repairs / Job Cards", () => {
  test.beforeEach(async ({ page }) => { await seed(page, { rows: { repair_jobs: JOBS } }); });

  test("board cards are distinct by status and open from the keyboard", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    const cards = page.locator(".job-board-cards .rc-row[role='button']");
    await expect(cards).toHaveCount(3);
    const tones = await page.evaluate(() => [...document.querySelectorAll(".job-board-cards .pill")].map(p => getComputedStyle(p).getPropertyValue("--badge-tone").trim()));
    expect(new Set(tones).size).toBe(3);
    await cards.first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#v-doc")).toBeVisible();
    await expect(page.locator("#s-edit")).toBeVisible();
    await expect(page.locator("#close-job-card")).toBeVisible();
  });

  test("the builder is split into labelled sections with required fields marked", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    await page.locator("#new-job").click();
    await expect(page.locator("#job-steps [data-step-link]:visible")).toHaveCount(4);
    await expect(page.locator(".job-step legend")).toHaveCount(5);
    for (const id of ["f-cust", "f-name", "f-fault"]) await expect(page.locator("#" + id)).toHaveAttribute("aria-required", "true");
    // Placeholder-only vehicle fields now have real labels
    for (const name of ["Make", "Model", "Year", "Registration plate"]) await expect(page.locator("#v-build").getByLabel(name, { exact: true })).toBeVisible();
    // Fields the page hides stay hidden
    await expect(page.locator("#f-company-driver-fields")).toBeHidden();
    await expect(page.locator("#f-landline-wrap")).toBeHidden();
  });

  test("saving with empty required fields explains the problem beside each field", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    await page.locator("#new-job").click();
    await page.locator("#save").click();
    await expect(page.locator("#f-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#f-name-error")).toHaveText(/customer name/i);
    await expect(page.locator("#f-fault-error")).toHaveText(/fault/i);
    await page.locator("#f-name").fill("Tendai Moyo");
    await expect(page.locator("#f-name-error")).toHaveText("");
    await expect(page.locator("#job-steps [data-step-link='customer']")).toHaveAttribute("data-complete", "");
  });

  test("leaving the builder with unsaved details asks first", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    await page.locator("#new-job").click();
    await page.waitForTimeout(500);
    await page.locator("#f-fault").fill("Brakes squeal");
    await page.locator("#b-back").click();
    const dialog = page.locator("#apr-message-dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("#v-build")).toBeVisible();
    expect(await page.locator("#f-fault").inputValue()).toBe("Brakes squeal");
    await page.locator("#b-back").click();
    await dialog.getByRole("button", { name: "Discard changes" }).click();
    await expect(page.locator("#v-list")).toBeVisible();
  });

  test("Escape in the edit dialog asks before discarding edits", async ({ page }) => {
    await openPage(page, "pages/repairs.html");
    await page.locator(".job-board-cards .rc-row").first().click();
    await page.locator("#s-edit").click();
    const modal = page.locator("#edit-job-modal");
    await expect(modal).not.toHaveClass(/hidden/);
    await page.waitForTimeout(400);
    await page.locator("#edit-customer-name").fill("Changed Name");
    await page.keyboard.press("Escape");
    await expect(page.locator("#apr-message-dialog")).toBeVisible();
    await page.locator("#apr-message-dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/hidden/);
    await page.keyboard.press("Escape");
    await page.locator("#apr-message-dialog").getByRole("button", { name: "Discard changes" }).click();
    await expect(modal).toHaveClass(/hidden/);
  });
});

test.describe("Checklist / Vehicle inspection", () => {
  test("required details are marked and explained beside each field", async ({ page }) => {
    await openPage(page, "pages/checklist.html");
    await page.locator("#new-checklist").click();
    for (const id of ["customer-name-input", "vehicle-registration-input", "checked-by-input", "fuel", "odometer"]) {
      await expect(page.locator("#" + id)).toHaveAttribute("aria-required", "true");
    }
    await page.evaluate(() => { const b = document.getElementById("save-checklist"); b.disabled = false; b.click(); });
    await expect(page.locator("#odometer-error")).toHaveText(/odometer/i);
    // The message sits in the same grid cell as its field
    const sameCell = await page.evaluate(() => document.getElementById("odometer-error").parentElement.contains(document.getElementById("odometer")));
    expect(sameCell).toBe(true);
  });

  test("a damaged part is labelled in words, not only by colour", async ({ page }) => {
    await openPage(page, "pages/checklist.html");
    await page.locator("#new-checklist").click();
    const bonnet = page.locator("[data-part='bonnet']");
    await expect(bonnet.locator(".vi-part-state")).toHaveText(/no damage/i);
    await bonnet.click();
    const picker = page.locator(".vi-part-dialog");
    await expect(picker).toBeVisible();
    await picker.getByText("Dent", { exact: true }).click();
    await picker.locator("[data-save]").click();
    await expect(bonnet).toHaveAttribute("data-condition", "Dent");
    await expect(bonnet.locator(".vi-part-state")).toHaveText(/dent/i);
    await expect(bonnet).toHaveAttribute("aria-label", /Dent/);
  });

  test("tabs report which list is shown and saved checklists show a status badge", async ({ page }) => {
    await seed(page, { rows: { job_condition_reports: [
      { id: "c1", checklist_number: 1001, status: "completed", confirmed_at: now, customer_name: "Tendai Moyo", vehicle_registration: "ABC 1234" },
      { id: "c2", checklist_number: 1002, status: "draft", customer_name: "Rudo K", vehicle_registration: "XYZ 987" },
    ] } });
    await openPage(page, "pages/checklist.html");
    await expect(page.locator("#tab-checklists")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".checklist-row .status-badge")).toHaveCount(2);
    await expect(page.locator(".checklist-row .status-badge").first()).toHaveText("Completed");
    await page.locator("#tab-drafts").click();
    await expect(page.locator("#tab-drafts")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#tab-checklists")).toHaveAttribute("aria-pressed", "false");
  });
});

const QUOTES = {
  quotations: [
    { id: "q1", quotation_number: 1024, walk_in_name: "Tendai Moyo", prepared_by: "Anna", created_at: "2026-12-25T08:00:00Z", status: "Approved", total_usd: 1250.5, total_zig: 32000 },
    { id: "q2", quotation_number: 1025, walk_in_name: "Rudo K", prepared_by: "Anna", created_at: "2026-11-01T08:00:00Z", status: "Draft", total_usd: 80, total_zig: 2100 },
  ],
  sales_orders: [{ id: "o1", order_number: 501, walk_in_name: "Farai N", created_at: "2026-12-11T08:00:00Z", status: "Pending", total_usd: 300, total_zig: 7800 }],
};

test.describe("Quotations", () => {
  test.beforeEach(async ({ page }) => { await seed(page, { rows: QUOTES }); });

  test("statuses are badges, money is right-aligned and actions stay collapsed until asked for", async ({ page }) => {
    await openPage(page, "pages/quotations.html");
    await expect(page.locator("#quotations-table .status-badge.status-approved")).toHaveText("Approved");
    await expect(page.locator("#quotations-table .status-badge.status-draft")).toHaveText("Draft");
    await expect(page.locator("#quotations-table .status-badge.status-expired")).toHaveCount(1);
    const align = await page.evaluate(() => getComputedStyle(document.querySelector("#quotations-table td.num")).textAlign);
    expect(align).toBe("right");
    const actions = page.locator(".quotation-actions-row").first();
    await expect(actions).toBeHidden();
    await page.locator(".quotation-row").first().click();
    await expect(actions).toBeVisible();
    await expect(actions.getByRole("button", { name: /Amend/ })).toBeVisible();
  });

  test("the creation form is numbered, labelled and keeps the total and Save in view", async ({ page }) => {
    await openPage(page, "pages/quotations.html");
    await expect(page.locator("#quotation-form .q-section-num")).toHaveCount(6);
    for (const name of ["Unit cost ($)", "Selling ($)", "Markup %", "Sundry price ($)"]) await expect(page.getByLabel(name, { exact: true })).toBeVisible();
    // The page keeps its own validation; the labels show which fields it requires.
    await expect(page.locator("label[for='quote-walkin-name'] .req")).toHaveCount(1);
    await expect(page.locator("label[for='quote-walkin-phone'] .req")).toHaveCount(1);
    const sticky = await page.evaluate(() => getComputedStyle(document.querySelector(".q-save-bar")).position);
    expect(sticky).toBe("sticky");
  });

  test("on a phone the lists become labelled cards with nothing cut off", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, "pages/quotations.html");
    const report = await page.evaluate(() => {
      const row = document.querySelector("#quotations-table .quotation-row");
      const cells = [...row.querySelectorAll("td[data-label]")];
      return { display: getComputedStyle(row).display, labels: cells.map(td => getComputedStyle(td, "::before").content), right: Math.max(...cells.map(td => td.getBoundingClientRect().right)), vw: innerWidth };
    });
    expect(report.display).toBe("grid");
    expect(report.labels).toContain('"Total USD"');
    expect(report.right).toBeLessThanOrEqual(report.vw);
  });
});

const DOCS = {
  invoices: [{ id: "i1", invoice_number: "INV-0007", customer_name: "Tendai Moyo", status: "partially_paid", total: 1500, amount_paid: 500, created_at: "2026-12-10T08:00:00Z", items: [{ d: "Brake pads", q: 1, p: 1500 }] }],
  receipts: [{ id: "r1", receipt_number: "RC-0101", amount: 250.75, payment_method: "Cash", issued_at: "2026-12-11T08:00:00Z", customer_name: "Rudo K", items: [] }],
};

test.describe("Receipts & Invoices", () => {
  test.beforeEach(async ({ page }) => { await seed(page, { rows: DOCS }); });

  test("each row names its document type and status, and opens from the keyboard", async ({ page }) => {
    await openPage(page, "pages/receipts.html");
    const receipt = page.locator(".doc-row--receipt").first();
    await expect(receipt.locator(".doc-type")).toHaveText("Receipt");
    await expect(receipt.locator(".status-badge")).toHaveText(/paid/i);
    await page.locator("[data-tab='invoices']").click();
    const invoice = page.locator(".doc-row--invoice").first();
    await expect(invoice.locator(".doc-type")).toHaveText("Invoice");
    await expect(invoice.locator(".status-badge")).toHaveText(/partially paid/i);
    await expect(invoice.locator(".rc-amt")).toHaveText(/Balance due/);
    await invoice.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#v-doc")).toBeVisible();
    await expect(page.locator("#customer-credit-panel")).toBeHidden();
  });

  test("the invoice builder has numbered sections, labels and named line-item fields", async ({ page }) => {
    await openPage(page, "pages/receipts.html");
    await page.locator("#new-inv").click();
    await expect(page.locator("#v-build .job-step legend")).toHaveCount(3);
    for (const name of ["Customer name", "Discount ($)", "Due date"]) await expect(page.getByLabel(name, { exact: true })).toBeVisible();
    await expect(page.locator("#items input[aria-label='Quantity']").first()).toBeVisible();
    await expect(page.locator("#customer-credit-panel")).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("#v-build .job-build-actions")).position)).toBe("sticky");
  });
});

test.describe("Shop / Inventory", () => {
  const parts = [
    { id: "p1", name: "Front brake pad set", part_number: "BP-1001", category: "Suspension", description: "Toyota Hilux 2016+", cost_price: 32, selling_price: 55.5, quantity_in_stock: 2, minimum_stock: 3 },
    { id: "p2", name: "Oil filter", part_number: "OF-22", category: "Engine Parts", cost_price: 4, selling_price: 1250, quantity_in_stock: 40, minimum_stock: 5 },
    { id: "p3", name: "Headlight bulb H4", part_number: "H4-55", category: "Auto Electrical Parts", cost_price: 3, selling_price: 7.5, quantity_in_stock: 0, minimum_stock: 2 },
  ];

  test("catalogue rows keep header order, align money and label stock in words", async ({ page }) => {
    await seed(page, { rows: { parts } });
    await openPage(page, "pages/shop.html");
    const heads = await page.locator("table:has(#parts-table) thead th").allTextContents();
    expect(heads.map(t => t.trim()).filter(Boolean).slice(0, 3)).toEqual(["Description", "Model / Part No.", "Category"]);
    const rows = page.locator("#parts-table tr");
    await expect(rows).toHaveCount(3);
    const labels = await rows.first().locator("td[data-label]").evaluateAll(cells => cells.map(c => c.dataset.label));
    expect(labels.slice(0, 2)).toEqual(["Description", "Model / part no."]);
    await expect(page.locator('#parts-table tr:has-text("Oil filter") td[data-label="Price + VAT"]')).toHaveText("$1,250.00");
    await expect(page.locator('#parts-table tr:has-text("Front brake") .status-badge')).toHaveText("Low stock");
    await expect(page.locator('#parts-table tr:has-text("Headlight") .status-badge')).toHaveText("Out of stock");
    await expect(page.locator('#parts-table tr:has-text("Oil filter") .status-badge')).toHaveCount(0);
    await expect(page.locator("#parts-table .edit-part-btn").first()).toHaveAttribute("aria-label", "Edit Front brake pad set");
    expect(page.pageErrors).toEqual([]);
  });

  test("low-stock alerts carry a text badge, not colour alone", async ({ page }) => {
    await seed(page, { rows: { parts } });
    await openPage(page, "pages/shop.html");
    const alerts = page.locator("#low-stock-alert .alert-row");
    await expect(alerts).toHaveCount(2);
    await expect(alerts.filter({ hasText: "Headlight" }).locator(".status-badge")).toHaveText("Out");
    await expect(alerts.filter({ hasText: "Front brake" }).locator(".status-badge")).toHaveText("Low");
  });

  test("quick sale tiles show stock state and the add-part form flags missing fields", async ({ page }) => {
    await seed(page, { rows: { parts } });
    await openPage(page, "pages/shop.html");
    await expect(page.locator(".quick-sale-product-card").first()).toBeVisible();
    await expect(page.locator(".quick-sale-product-card .stock.low")).toHaveCount(1);
    await page.locator("#part-submit").click();
    await expect(page.locator("#part-name-error")).toBeVisible();
    await expect(page.locator("#part-name")).toHaveAttribute("aria-invalid", "true");
    await page.locator("#part-name").fill("Spark plug");
    await expect(page.locator("#part-name-error")).toHaveText("");
    await expect(page.locator("#part-name")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("catalogue fits the laptop width and becomes cards on phones", async ({ page }) => {
    await seed(page, { rows: { parts } });
    await page.setViewportSize({ width: 1440, height: 900 });
    await openPage(page, "pages/shop.html");
    const fit = await page.evaluate(() => { const t = document.getElementById("parts-table").closest("table"); return { over: t.scrollWidth - t.parentElement.clientWidth, w: t.parentElement.clientWidth, cells: [...t.tHead.rows[0].cells].map(c => Math.round(c.getBoundingClientRect().width)) }; });
    expect(fit.over).toBeLessThanOrEqual(2);
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.locator('#parts-table tr:first-child td[data-label="Stock"]')).toBeVisible();
  });
});

test.describe("Customers", () => {
  const customers = [
    { id: "c1", customer_code: "CID-014", full_name: "Tendai Moyo", phone: "+263 77 123 4567", email: "t@gmail.com", created_at: "2026-11-02T08:00:00Z", vehicles: [{ id: "v1", license_plate: "ABC 1234", make: "Toyota", model: "Hilux", year: 2018 }, { id: "v2", license_plate: "AFG 9921" }] },
    { id: "c2", customer_code: "CID-015", full_name: "Rudo Banda", is_company: true, company_name: "Banda Logistics", supervisor_name: "Rudo Banda", phone: "+263 71 555 0000", created_at: "2026-12-01T08:00:00Z", vehicles: [] },
  ];

  test("directory shows contact and plates, and actions name the customer", async ({ page }) => {
    await seed(page, { rows: { customers } });
    await openPage(page, "pages/customers.html");
    await expect(page.locator("#customers-table tr")).toHaveCount(2);
    await expect(page.locator("#customer-directory-description")).toHaveText("2 active customers");
    const first = page.locator('#customers-table tr[data-customer-id="c1"]');
    await expect(first.locator(".plate-chip")).toHaveCount(2);
    await expect(first.locator(".customer-phone")).toHaveAttribute("href", "tel:+263771234567");
    await expect(page.locator('#customers-table tr[data-customer-id="c2"] .customer-muted')).toHaveText("No vehicle yet");
    await expect(first.locator(".customer-job-card")).toHaveAttribute("aria-label", "Open job card for Tendai Moyo");
    await expect(page.locator("#customer-cancel-edit")).toBeHidden();
    expect(page.pageErrors).toEqual([]);
  });

  test("search matches plates without spaces and explains an empty result", async ({ page }) => {
    await seed(page, { rows: { customers } });
    await openPage(page, "pages/customers.html");
    await page.locator("#customer-directory-search").fill("afg9921");
    await expect(page.locator("#customers-table tr[data-customer-id]")).toHaveCount(1);
    await expect(page.locator("#customer-directory-description")).toHaveText(/1 of 2 customers match/);
    await page.locator("#customer-directory-search").fill("zzz");
    await expect(page.locator("#customers-table strong")).toHaveText(/No customers match/);
    await page.locator("[data-clear-customer-search]").click();
    await expect(page.locator("#customers-table tr[data-customer-id]")).toHaveCount(2);
    await expect(page.locator("#customer-directory-search")).toBeFocused();
  });

  test("form is grouped, marks required fields and the directory fits each width", async ({ page }) => {
    await seed(page, { rows: { customers } });
    await openPage(page, "pages/customers.html");
    await expect(page.locator(".customer-form__group")).toHaveCount(2);
    await expect(page.locator(".label-line:has(#cust-name-label) .req")).toHaveCount(1);
    await expect(page.locator(".label-line:has(#cust-phone-label) .req")).toHaveCount(1);
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const over = await page.evaluate(() => {
        const t = document.querySelector(".customer-directory table");
        return Math.max(t.scrollWidth - t.parentElement.clientWidth, document.documentElement.scrollWidth - innerWidth);
      });
      expect(over, `customer directory overflow at ${width}px`).toBeLessThanOrEqual(2);
    }
  });
});

test.describe("Role visibility after the module changes", () => {
  const parts = [{ id: "p1", name: "Oil filter", part_number: "OF-22", category: "Engine Parts", cost_price: 4, selling_price: 9, quantity_in_stock: 1, minimum_stock: 5 }];

  test("workshop role still loses money, sale and stock-editing controls", async ({ page }) => {
    await seed(page, { role: "workshop", rows: { parts } });
    await openPage(page, "pages/shop.html");
    await expect(page.locator("body")).toHaveAttribute("data-role", "workshop");
    for (const id of ["#shop-quick-sale", "#shop-add-part", "#shop-stock-summary", "#shop-restocks"]) await expect(page.locator(id)).toBeHidden();
    await expect(page.locator("#parts-table tr")).toHaveCount(1);
    await expect(page.locator("#parts-table .status-badge")).toHaveText("Low stock");
    await expect(page.locator("#parts-table button").first()).toBeHidden();
    expect(page.pageErrors).toEqual([]);
  });

  test("workshop role cannot create quotations or reach the invoice action", async ({ page }) => {
    await seed(page, { role: "workshop" });
    await openPage(page, "pages/quotations.html");
    await expect(page.locator("#quotation-create")).toBeHidden();
    await expect(page.locator(".q-save-bar")).toBeHidden();
    await openPage(page, "pages/repairs.html");
    await expect(page.locator("#s-inv")).toBeHidden();
    expect(page.pageErrors).toEqual([]);
  });

  test("super admin keeps every control", async ({ page }) => {
    await seed(page, { rows: { parts } });
    await openPage(page, "pages/shop.html");
    for (const id of ["#shop-quick-sale", "#shop-add-part", "#shop-stock-summary"]) await expect(page.locator(id)).toBeVisible();
    await expect(page.locator("#parts-table .edit-part-btn")).toBeVisible();
  });
});
