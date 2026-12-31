import supabase from "./supabaseClient.js";
import { getRate } from "./currency.js";
import { confirmTypedDelete, installBulkDelete } from "./bulk-delete.js";
import { loadBusinessTaxProfile as fetchBusinessTaxProfile } from "./business-tax.js";

const form = document.getElementById("part-form");
const tableBody = document.getElementById("parts-table");
installBulkDelete({
  tbody: tableBody,
  table: "parts",
  label: "part",
  getId: row => row.dataset.partId,
  foreignKeyMessage: "Parts may still be linked to purchasing history. Apply supabase/migrations/part-history-delete.sql to preserve purchase snapshots and allow safe deletion.",
});
const restocksTableBody = document.getElementById("restocks-table");
const PART_CATEGORIES = ["Suspension", "Body Parts", "Engine Parts", "Interior", "Auto Electrical Parts", "Air Bags", "Other"];

const editModal = document.getElementById("edit-part-modal");
const editName = document.getElementById("edit-part-name");
const editPartNumber = document.getElementById("edit-part-number");
const editDescription = document.getElementById("edit-part-description");
const editCategory = document.getElementById("edit-part-category");

const editMinimumStock = document.getElementById("edit-part-minimum-stock");
const stockAdjustmentModal = document.getElementById("stock-adjustment-modal");
const stockAdjustmentPartName = document.getElementById("stock-adjustment-part-name");
const stockAdjustmentCurrent = document.getElementById("stock-adjustment-current");
const stockAdjustmentDelta = document.getElementById("stock-adjustment-delta");
const stockAdjustmentReason = document.getElementById("stock-adjustment-reason");
const stockAdjustmentReference = document.getElementById("stock-adjustment-reference");
const stockAdjustmentMessage = document.getElementById("stock-adjustment-message");
const stockAdjustmentSave = document.getElementById("stock-adjustment-save");
const stockAdjustmentCancel = document.getElementById("stock-adjustment-cancel");
const editCost = document.getElementById("edit-part-cost");
const editPrice = document.getElementById("edit-part-price");
const editVatRate = document.getElementById("edit-part-vat-rate");
const vatRate = document.getElementById("part-vat-rate");
const editSaveBtn = document.getElementById("edit-part-save");
const editDeleteBtn = document.getElementById("edit-part-delete");
const editCancelBtn = document.getElementById("edit-part-cancel");
const restockModal = document.getElementById("restock-modal");
const restockPartName = document.getElementById("restock-part-name");
const restockSupplier = document.getElementById("restock-supplier");
const restockSupplierEmail = document.getElementById("restock-supplier-email");
const restockQuantity = document.getElementById("restock-quantity");
const restockUnitCost = document.getElementById("restock-unit-cost");
const restockPaymentStatus = document.getElementById("restock-payment-status");
const restockPaymentAccountField = document.getElementById("restock-payment-account-field");
const restockPaymentAccount = document.getElementById("restock-payment-account");
const restockMessage = document.getElementById("restock-message");
const restockSaveBtn = document.getElementById("restock-save");
const restockCancelBtn = document.getElementById("restock-cancel");
const restockEmailOrderBtn = document.getElementById("restock-email-order");
const purchasePrintModal = document.getElementById("purchase-print-modal");
const purchasePrintSummary = document.getElementById("purchase-print-summary");
const purchasePrintType = document.getElementById("purchase-print-type");
const totalUnitsEl = document.getElementById("shop-total-units");
const costValueEl = document.getElementById("shop-cost-value");
const retailValueEl = document.getElementById("shop-retail-value");
const unitsSoldEl = document.getElementById("shop-units-sold");
const salesValueEl = document.getElementById("shop-sales-value");

let currentEditId = null;
let currentRestockPart = null;
let currentAdjustmentPart = null;
let stockAdjustmentInProgress = false;
let stockAdjustmentsAvailable = false;
let restockSubmissionInProgress = false;
let partSubmissionInProgress = false;
let completedPurchase = null;
let allSuppliers = [];              // [{id, name}]
let purchaseAccounts = [];
let currentPartSuppliers = {};      // part_id -> [{id, name, is_preferred}]
let MARKUP_RATE = 0.15;
let BUSINESS_VAT_REGISTERED = false;
let BUSINESS_VAT_RATE = 0;

async function loadBusinessTaxProfile() {
  try {
    const profile = await fetchBusinessTaxProfile(supabase);
    BUSINESS_VAT_REGISTERED = profile.vatRegistered;
    BUSINESS_VAT_RATE = profile.vatRate;
  } catch (error) {
    console.error("Could not load business VAT settings:", error);
    BUSINESS_VAT_REGISTERED = false;
    BUSINESS_VAT_RATE = 0;
  }
  const options = `<option value="0">0%</option>${BUSINESS_VAT_REGISTERED && BUSINESS_VAT_RATE > 0 ? `<option value="${BUSINESS_VAT_RATE}">${BUSINESS_VAT_RATE}%</option>` : ""}`;
  [vatRate, editVatRate].forEach(select => {
    if (!select) return;
    select.innerHTML = options;
    select.value = String(BUSINESS_VAT_REGISTERED ? BUSINESS_VAT_RATE : 0);
    select.disabled = true;
  });
}
let settingsRowId = null;

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}
function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}
function sellingPriceFor(cost, markupRate = MARKUP_RATE) {
  return (Math.max(0, Number(cost) || 0) * (1 + markupRate)).toFixed(2);
}
function updateSellingPrice(costInput, priceInput, markupInput, vatInput) {
  if (costInput && priceInput) {
    const markupPercent = markupInput?.value === "" || !markupInput ? MARKUP_RATE * 100 : Number(markupInput.value);
    priceInput.value = sellingPriceFor(
      costInput.value,
      (Number.isFinite(markupPercent) ? markupPercent : MARKUP_RATE * 100) / 100,
      Number(vatInput?.value ?? 0),
    );
  }
}
function updateMarkupFromPrice(costInput, priceInput, markupInput) {
  const cost = Number(costInput?.value);
  const price = Number(priceInput?.value);
  if (!markupInput || !Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price)) return;
  markupInput.value = ((price / cost - 1) * 100).toFixed(1);
}

// ---- Configurable markup ----
async function loadMarkupRate() {
  const { data, error } = await supabase.from("settings").select("id, markup_rate").single();
  if (!error && data) {
    MARKUP_RATE = Number(data.markup_rate ?? 0.15);
    settingsRowId = data.id;
  }
  document.getElementById("markup-rate-input").value = (MARKUP_RATE * 100).toFixed(1);
  document.getElementById("part-markup-rate").value = (MARKUP_RATE * 100).toFixed(1);
}

document.getElementById("save-markup-btn")?.addEventListener("click", async () => {
  const pct = parseFloat(document.getElementById("markup-rate-input").value);
  if (!Number.isFinite(pct) || pct < 0) { alert("Enter a valid percentage."); return; }
  MARKUP_RATE = pct / 100;
  if (settingsRowId) {
    const { error } = await supabase.from("settings").update({ markup_rate: MARKUP_RATE }).eq("id", settingsRowId);
    if (error) { alert("Failed to save markup rate: " + error.message); return; }
  }
  updateSellingPrice(document.getElementById("part-cost"), document.getElementById("part-price"), document.getElementById("part-markup-rate"), vatRate);
  updateSellingPrice(editCost, editPrice, document.getElementById("edit-part-markup-rate"), editVatRate);
  window.aprToast?.("Markup rate updated", "success", "New parts and edits will use this rate. Use Apply to All Existing Parts to update existing prices.");
});

document.getElementById("apply-markup-all-btn")?.addEventListener("click", async () => {
  if (!await window.aprConfirm(`Recalculate the selling price of every part at ${(MARKUP_RATE * 100).toFixed(1)}%? This overwrites any manually adjusted prices.`, { title: "Apply markup to all parts", confirmLabel: "Update all prices", danger: true })) return;
  const { data: parts, error } = await supabase.from("parts").select("id, cost_price, vat_rate");
  if (error) { alert("Failed to load parts: " + error.message); return; }
  for (const p of parts || []) {
    const { error: updateError } = await supabase.from("parts").update({
      selling_price: Number(sellingPriceFor(p.cost_price)),
    }).eq("id", p.id);
    if (updateError) { alert(`Failed to update a part's price: ${updateError.message}`); return; }
  }
  window.aprToast?.("Selling prices updated", "success");
  await loadParts();
});

async function loadSuppliersIntoSelect() {
  const [{ data, error }, { data: accountData, error: accountError }] = await Promise.all([
    supabase.from("suppliers").select("id, name, email").order("name"),
    supabase.from("accounts").select("id, code, name").eq("is_active", true).order("code"),
  ]);
  if (error) { console.error("Error loading suppliers:", error); return; }
  if (accountError) console.error("Error loading purchase payment accounts:", accountError);
  allSuppliers = data || [];
  purchaseAccounts = accountData || [];
  if (restockSupplier) document.getElementById("restock-supplier-options").innerHTML = allSuppliers.map(s => `<option value="${escapeHtml(s.name)}"></option>`).join("");
  const paymentOptions = purchaseAccounts.filter(account => ["1000", "1010"].includes(account.code));
  if (restockPaymentAccount) restockPaymentAccount.innerHTML = `<option value="">Select cash or bank account…</option>${paymentOptions.map(account => `<option value="${account.id}">${escapeHtml(account.code)} — ${escapeHtml(account.name)}</option>`).join("")}`;
}

async function loadPartSuppliersMap() {
  const { data, error } = await fetchAllShopRows(() => supabase.from("part_suppliers").select("part_id, is_preferred, suppliers(id, name)"));
  if (error) { console.error("Error loading part-supplier links:", error); return {}; }
  const map = {};
  (data || []).forEach(row => {
    if (!row.suppliers) return;
    if (!map[row.part_id]) map[row.part_id] = [];
    map[row.part_id].push({ id: row.suppliers.id, name: row.suppliers.name, is_preferred: row.is_preferred });
  });
  return map;
}

// ---- Load + render parts ----
let allPartsData = [];

async function fetchAllShopRows(queryFactory, pageSize = 1000) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await queryFactory().range(offset, offset + pageSize - 1);
    if (error) return { data: null, error };
    const page = data || [];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return { data: rows, error: null };
}

async function loadParts() {
  const [{ data, error }, partSuppliersMap] = await Promise.all([
    fetchAllShopRows(() => supabase.from("parts").select("*").order("name")),
    loadPartSuppliersMap(),
  ]);
  currentPartSuppliers = partSuppliersMap;

  if (error) {
    console.error("Error loading parts:", error);
    tableBody.innerHTML = `<tr><td colspan="9" class="empty-state" role="alert">Could not load parts: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  allPartsData = data || [];
  refreshCategoryFilter(allPartsData);
  renderStockSummary(allPartsData);
  renderLowStockAlert(allPartsData);
  applyPartsFilters();
}

function refreshCategoryFilter(parts) {
  const filter = document.getElementById("parts-category-filter");
  if (!filter) return;
  const selected = filter.value;
  const categories = [...new Set(parts.map(part => String(part.category || "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  filter.innerHTML = `<option value="">All categories</option>${categories.map(category =>
    `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
  ).join("")}`;
  filter.value = categories.includes(selected) ? selected : "";
}

// Display only: dollar amounts with thousands separators.
const usdText = value => "$" + Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function renderPartsTable(data) {
  if (!data || data.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="9" class="empty-state">${allPartsData.length ? "No parts match your search" : "No parts yet — add your first one above"}</td></tr>`;
    return;
  }

  tableBody.innerHTML = data.map(p => {
    const margin = p.selling_price - p.cost_price;
    const marginPct = p.cost_price > 0 ? ((margin / p.cost_price) * 100).toFixed(0) : "—";
    const alertLevel = Number(p.minimum_stock || 0);
    const isLowStock = Number(p.quantity_in_stock) <= alertLevel;
    const stockClass = isLowStock ? "stock-low" : "stock-ok";
    const quantity = Number(p.quantity_in_stock || 0);
    const stockBadge = quantity < 1 ? '<span class="status-badge status-danger">Out of stock</span>' : isLowStock ? '<span class="status-badge status-warning">Low stock</span>' : "";
    const linked = currentPartSuppliers[p.id] || [];
    const supplierChips = linked.length
      ? linked.map(l => `<span class="supplier-chip ${l.is_preferred ? "preferred" : ""}">${l.is_preferred ? "★ " : ""}${escapeHtml(l.name)}</span>`).join("")
      : `<span style="color:var(--text-muted);">—</span>`;
    return `
      <tr data-part-id="${escapeHtml(p.id)}">
        <td data-label="Description"><div class="part-description">${escapeHtml(p.description || "—")}</div></td>
        <td data-label="Model / part no."><strong>${escapeHtml(p.name)}</strong><span class="part-number doc-ref">${escapeHtml(p.part_number || "No part number")}</span></td>
        <td data-label="Category">${escapeHtml(p.category || "—")}</td>
        <td data-label="Cost" class="num">${usdText(p.cost_price)}</td>
        <td data-label="Price + VAT" class="num">${usdText(p.selling_price)}</td>
        <td data-label="Margin" class="num"><span class="margin-badge">+$${margin.toFixed(2)}<small> ${marginPct}%</small></span></td>
        <td data-label="Stock" class="num ${stockClass}"><span class="stock-qty">${p.quantity_in_stock}</span>${alertLevel > 0 ? ` <small> / alert at ${Number.isInteger(alertLevel) ? alertLevel : alertLevel.toFixed(1)}</small>` : ""}${stockBadge}</td>
        <td data-label="Suppliers">${supplierChips}</td>
        <td class="actions"><div class="part-row-actions"><button class="btn restock-part-btn" type="button" aria-label="Restock ${escapeHtml(p.name)}" title="Restock part"><i data-lucide="package-plus"></i><span class="part-action-label">Restock</span></button>${stockAdjustmentsAvailable ? `<button class="btn adjust-stock-btn" type="button" aria-label="Adjust stock for ${escapeHtml(p.name)}" title="Adjust stock"><i data-lucide="sliders-horizontal"></i></button>` : ""}<button class="btn edit-part-btn" type="button" aria-label="Edit ${escapeHtml(p.name)}" title="Edit part"><i data-lucide="pencil"></i></button><button class="btn part-delete-btn" type="button" aria-label="Delete ${escapeHtml(p.name)}" title="Delete part"><i data-lucide="trash-2"></i><span class="part-action-label">Delete</span></button></div></td>
      </tr>
    `;
  }).join("");

  if (window.lucide) lucide.createIcons();

  document.querySelectorAll(".edit-part-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const part = allPartsData.find(item => item.id === btn.closest("tr").dataset.partId);
      if (!part) return;
      openEditModal(part);
    });
  });
  document.querySelectorAll(".adjust-stock-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const part = allPartsData.find(item => item.id === btn.closest("tr").dataset.partId);
      if (part) openStockAdjustment(part);
    });
  });
  document.querySelectorAll(".restock-part-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const part = allPartsData.find(item => item.id === btn.closest("tr").dataset.partId);
      if (part) openRestockModal(part);
    });
  });
  document.querySelectorAll(".part-delete-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const part = allPartsData.find(item => item.id === btn.closest("tr").dataset.partId);
      if (part && await deletePart(part.id, part.name)) {
        await loadParts();
        await loadQuickSaleData();
      }
    });
  });
}

function applyPartsFilters() {
  const term = document.getElementById("parts-search")?.value.trim().toLowerCase() || "";
  const category = document.getElementById("parts-category-filter")?.value || "";
  const filtered = allPartsData.filter(part =>
    (!category || part.category === category) &&
    (!term || [part.part_number, part.name, part.description, part.category].some(value => String(value || "").toLowerCase().includes(term)))
  );
  renderPartsTable(filtered);
  const resultCount = document.getElementById("parts-filter-count");
  if (resultCount) {
    resultCount.textContent = term || category
      ? `Showing ${filtered.length} of ${allPartsData.length} parts`
      : `${allPartsData.length} parts in catalogue`;
  }
}
document.getElementById("parts-search")?.addEventListener("input", applyPartsFilters);
document.getElementById("parts-category-filter")?.addEventListener("change", applyPartsFilters);
document.getElementById("parts-clear-filters")?.addEventListener("click", () => {
  document.getElementById("parts-search").value = "";
  document.getElementById("parts-category-filter").value = "";
  applyPartsFilters();
});

async function renderStockSummary(parts) {
  const totals = parts.reduce((acc, part) => {
    const qty = Number(part.quantity_in_stock || 0);
    acc.units += qty;
    acc.cost += qty * Number(part.cost_price || 0);
    acc.retail += qty * Number(part.selling_price || 0);
    return acc;
  }, { units: 0, cost: 0, retail: 0 });

  if (totalUnitsEl) totalUnitsEl.textContent = totals.units.toLocaleString("en-US");
  if (costValueEl) costValueEl.textContent = formatMoney(totals.cost);
  if (retailValueEl) retailValueEl.textContent = formatMoney(totals.retail);

  const rate = await getRate();
  const costZigEl = document.getElementById("shop-cost-value-zig");
  const retailZigEl = document.getElementById("shop-retail-value-zig");
  if (costZigEl) costZigEl.textContent = `≈ ZiG ${(totals.cost * rate).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (retailZigEl) retailZigEl.textContent = `≈ ZiG ${(totals.retail * rate).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

async function loadSalesAnalysis() {
  const [repairParts, orderItems] = await Promise.all([
    fetchAllShopRows(() => supabase.from("job_parts").select("job_id, quantity, price_at_time, repair_jobs!inner(status)")),
    fetchAllShopRows(() => supabase.from("sales_order_items").select("quantity, total_usd, sales_orders!inner(status, repair_job_id)")),
  ]);
  const error = repairParts.error || orderItems.error;
  if (error) {
    console.error("Error loading Shop sales analysis:", error);
    if (unitsSoldEl) unitsSoldEl.textContent = "Unavailable";
    if (salesValueEl) salesValueEl.textContent = "Unavailable";
    return;
  }

  const completedStatuses = new Set(["Ready for Pickup", "Collected", "Unclaimed"]);
  const confirmedOrderItems = (orderItems.data || []).filter(row => row.sales_orders?.status === "Confirmed");
  const confirmedRepairJobs = new Set(confirmedOrderItems
    .map(row => row.sales_orders?.repair_job_id)
    .filter(Boolean));
  const soldRepairParts = (repairParts.data || []).filter(row =>
    completedStatuses.has(row.repair_jobs?.status) && !confirmedRepairJobs.has(row.job_id)
  );
  const unitsSold = [...soldRepairParts, ...confirmedOrderItems]
    .reduce((sum, row) => sum + Number(row.quantity || 0), 0);
  const salesValue = soldRepairParts.reduce((sum, row) =>
    sum + Number(row.quantity || 0) * Number(row.price_at_time || 0), 0
  ) + confirmedOrderItems.reduce((sum, row) => sum + Number(row.total_usd || 0), 0);

  if (unitsSoldEl) unitsSoldEl.textContent = unitsSold.toLocaleString("en-US");
  if (salesValueEl) salesValueEl.textContent = formatMoney(salesValue);
  const salesValueZigEl = document.getElementById("shop-sales-value-zig");
  if (salesValueZigEl) {
    const rate = await getRate();
    salesValueZigEl.textContent = `≈ ZiG ${(salesValue * rate).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
}

// ---- Alerts: low stock (with a best-effort browser notification) + best sellers ----
function renderLowStockAlert(parts) {
  const el = document.getElementById("low-stock-alert");
  if (!el) return;
  const lowStock = parts.filter(p => Number(p.minimum_stock || 0) > 0 && Number(p.quantity_in_stock || 0) <= Number(p.minimum_stock));
  el.innerHTML = lowStock.length
    ? lowStock.map(p => `<div class="alert-row"><span>${escapeHtml(p.name)}</span><span class="alert-row__qty"><strong class="stock-low">${p.quantity_in_stock} left</strong> <span class="status-badge ${Number(p.quantity_in_stock || 0) < 1 ? "status-danger\">Out" : "status-warning\">Low"}</span></span></div>`).join("")
    : `<p class="empty-state">Stock levels are healthy.</p>`;

  // Best-effort only — this fires while the tab is open, it's not a true
  // push notification (that needs a service worker + push server, which is
  // a much bigger project than this page). The on-page list above is the
  // reliable part; this is just a bonus if the browser allows it.
  if (lowStock.length && "Notification" in window) {
    if (Notification.permission === "granted") {
      new Notification("Low stock", { body: `${lowStock.length} part(s) at or below minimum level: ${lowStock.map(p => p.name).join(", ")}` });
    } else if (Notification.permission !== "denied") {
      Notification.requestPermission();
    }
  }
}

async function renderTopSellers() {
  const el = document.getElementById("top-sellers-alert");
  if (!el) return;
  const { data, error } = await supabase.from("job_parts").select("part_id, part_name, quantity");
  if (error) { console.error("Error loading sales history:", error); return; }

  const totals = {};
  (data || []).forEach(row => {
    if (!row.part_id) return;
    totals[row.part_id] = totals[row.part_id] || { name: row.part_name, qty: 0 };
    totals[row.part_id].qty += Number(row.quantity || 0);
  });
  const sorted = Object.values(totals).sort((a, b) => b.qty - a.qty).slice(0, 5);

  el.innerHTML = sorted.length
    ? sorted.map(s => `<div class="alert-row"><span>${escapeHtml(s.name)}</span><strong>${s.qty} sold</strong></div>`).join("")
    : `<span style="color:var(--text-muted); font-size:.85rem;">No sales recorded yet.</span>`;
}

async function loadRestocks() {
  if (!restocksTableBody) return;
  const { data, error } = await supabase
    .from("restocks")
    .select("id, quantity, unit_cost, restocked_at, part_name, invoice_number, payment_status, suppliers(id, name), payables(id)")
    .order("restocked_at", { ascending: false })
    .limit(50);
  if (error) {
    restocksTableBody.innerHTML = `<tr><td colspan="7" style="color:var(--danger)">Failed to load restocks: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }
  restocksTableBody.innerHTML = data?.length ? data.map(restock => {
    const date = new Date(restock.restocked_at);
    const dateLabel = Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const onCredit = restock.payment_status === "on_credit";
    return `
      <tr id="restock-${restock.id}">
        <td><strong>${escapeHtml(restock.part_name || "Unnamed part")}</strong></td>
        <td>${restock.suppliers?.id ? `<a href="suppliers.html#supplier-${encodeURIComponent(restock.suppliers.id)}">${escapeHtml(restock.suppliers.name)}</a>` : "No supplier"}</td>
        <td><span class="restock-quantity">+${Number(restock.quantity || 0)}</span></td>
        <td><strong>$${Number(restock.unit_cost || 0).toFixed(2)}</strong></td>
        <td>${restock.payables?.id ? `<a href="payables.html#payable-${encodeURIComponent(restock.payables.id)}">${escapeHtml(restock.invoice_number || "View bill")}</a>` : escapeHtml(restock.invoice_number || "—")}</td>
        <td><span class="restock-payment ${onCredit ? "credit" : "paid"}"><i data-lucide="${onCredit ? "clock-3" : "circle-check"}"></i>${onCredit ? "On credit" : "Paid"}</span></td>
        <td><time class="restock-date" datetime="${escapeHtml(restock.restocked_at || "")}">${dateLabel}</time></td>
      </tr>`;
  }).join("") : `<tr><td colspan="7" style="color:var(--text-muted)">No restocks recorded yet</td></tr>`;
  if (window.lucide) lucide.createIcons();
  const targetId = window.location.hash.match(/^#restock-(\d+)$/)?.[1];
  if (targetId) document.getElementById(`restock-${targetId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

// ---- Restock modal ----
function openRestockModal(part) {
  currentRestockPart = part;
  restockSaveBtn.disabled = false;
  restockPartName.textContent = part.name;
  restockQuantity.value = 1;
  restockUnitCost.value = Number(part.cost_price || 0).toFixed(2);
  const preferred = (currentPartSuppliers[part.id] || []).find(l => l.is_preferred);
  const preferredId = preferred?.id || part.supplier_id;
  restockSupplier.value = allSuppliers.find(s => s.id === preferredId)?.name || "";
  document.getElementById("restock-supplier-email").value = allSuppliers.find(s => s.id === preferredId)?.email || "";
  restockPaymentStatus.value = "paid";
  restockPaymentAccount.value = "";
  restockPaymentAccountField.hidden = false;
  restockMessage.textContent = "";
  restockMessage.dataset.tone = "";
  restockModal.classList.remove("hidden");
  restockModal.style.display = "flex";
}

function showPurchasePrintChoice(purchase) {
  completedPurchase = purchase;
  purchasePrintSummary.textContent = `${purchase.partName} × ${purchase.quantity} from ${purchase.supplierName} · ${purchase.invoiceNumber} · ${formatMoney(purchase.total)}`;
  purchasePrintModal.classList.remove("hidden");
  purchasePrintModal.style.display = "flex";
  if (window.lucide) lucide.createIcons();
}

function printPurchaseReceipt() {
  if (!completedPurchase) return;
  const mode = purchasePrintType.value;
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("The receipt could not open because the browser blocked the print window. Allow pop-ups and try again.");
    return;
  }
  const p = completedPurchase;
  const width = mode === "thermal" ? "74mm" : "100%";
  printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Purchase receipt ${escapeHtml(p.invoiceNumber)}</title>
    <style>@page{size:${mode === "thermal" ? "80mm auto" : "A4"};margin:${mode === "thermal" ? "3mm" : "15mm"}}body{font:14px Arial,sans-serif;color:#111;margin:0 auto;width:${width};max-width:${mode === "thermal" ? "74mm" : "720px"}}h1{font-size:20px;text-align:center}p{margin:7px 0}.total{font-weight:bold;border-top:1px solid #333;padding-top:8px}table{width:100%;border-collapse:collapse}td{padding:6px 0;border-bottom:1px solid #ddd}@media print{body{width:${width}}}</style></head>
    <body><h1>Purchase receipt</h1><p><strong>Centric Auto Mobile</strong></p><p>Invoice: ${escapeHtml(p.invoiceNumber)}</p><p>Date: ${escapeHtml(p.date)}</p><p>Supplier: ${escapeHtml(p.supplierName)}</p><table><tr><td>${escapeHtml(p.partName)} × ${p.quantity}</td><td style="text-align:right">${formatMoney(p.total)}</td></tr></table><p>Unit cost: ${formatMoney(p.unitCost)}</p><p class="total">Total: ${formatMoney(p.total)}</p><script>window.addEventListener("load",()=>window.print());<\/script></body></html>`);
  printWindow.document.close();
}

document.getElementById("purchase-print-now")?.addEventListener("click", printPurchaseReceipt);
document.getElementById("purchase-print-close")?.addEventListener("click", () => {
  purchasePrintModal.classList.add("hidden");
  purchasePrintModal.style.display = "none";
  completedPurchase = null;
});

restockEmailOrderBtn?.addEventListener("click", () => {
  if (!currentRestockPart) return;
  const supplierName = restockSupplier.value.trim();
  const supplier = allSuppliers.find(item => item.name.toLowerCase() === supplierName.toLowerCase());
  const email = (restockSupplierEmail.value || supplier?.email || "").trim();
  if (!supplierName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alert("Enter a supplier name and email address before composing the order.");
    return;
  }
  const quantity = Number(restockQuantity.value);
  const unitCost = Number(restockUnitCost.value);
  if (!Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(unitCost) || unitCost < 0) {
    alert("Enter a valid quantity and unit cost before composing the order.");
    return;
  }
  const subject = `Parts order request — ${currentRestockPart.name}`;
  const body = `Hello ${supplierName},\n\nPlease confirm availability and delivery for:\n${currentRestockPart.name} × ${quantity}\nExpected unit cost: ${formatMoney(unitCost)}\n\nPlease reply with your confirmation and expected delivery date.\n\nCentric Auto Mobile`;
  window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
restockSupplier?.addEventListener("input", () => {
  const supplier = allSuppliers.find(item => item.name.toLowerCase() === restockSupplier.value.trim().toLowerCase());
  if (supplier) restockSupplierEmail.value = supplier.email || "";
  else restockSupplierEmail.value = "";
});

function closeRestockModal() {
  restockModal.classList.add("hidden");
  restockModal.style.display = "none";
  currentRestockPart = null;
}

async function createShopPurchase({ part, quantity, unitCost, supplierId, paymentStatus, cashAccountId, purchaseDate }) {
  if (!supplierId) return { error: new Error("Select the supplier for this stock purchase.") };
  const { data, error } = await supabase.rpc("record_shop_restock_atomic", {
    p_part_id: part.id,
    p_supplier_id: supplierId,
    p_quantity: quantity,
    p_unit_cost: unitCost,
    p_payment_status: paymentStatus,
    p_cash_account_id: paymentStatus === "paid" ? cashAccountId : null,
    p_purchase_date: purchaseDate,
  });
  if (error) return { error };
  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.restock_id || !result?.invoice_number) {
    return { error: new Error("The stock purchase was not confirmed by the database.") };
  }
  return {
    restock: { id: result.restock_id },
    invoiceNumber: result.invoice_number,
    total: Number(result.total_cost || quantity * unitCost),
  };
}

restockCancelBtn?.addEventListener("click", closeRestockModal);
restockModal?.addEventListener("click", event => { if (event.target === restockModal) closeRestockModal(); });

restockPaymentStatus?.addEventListener("change", () => {
  const paidNow = restockPaymentStatus.value === "paid";
  restockPaymentAccountField.hidden = !paidNow;
  restockPaymentAccount.required = paidNow;
});

restockSaveBtn?.addEventListener("click", async () => {
  if (!currentRestockPart || restockSubmissionInProgress) return;
  const part = currentRestockPart;
  const quantity = parseInt(restockQuantity.value, 10);
  const unitCost = parseFloat(restockUnitCost.value);
  const paymentStatus = restockPaymentStatus.value;
  const cashAccountId = restockPaymentAccount.value;
  if (!Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(unitCost) || unitCost < 0) {
    alert("Enter a valid quantity and unit cost.");
    return;
  }
  if (quantity * unitCost <= 0) {
    alert("The stock purchase total must be greater than zero.");
    return;
  }
  if (!purchaseAccounts.some(account => account.code === "1200")) {
    alert("Parts Inventory account (code 1200) is missing from the Chart of Accounts.");
    return;
  }
  if (paymentStatus === "paid" && (!cashAccountId || !purchaseAccounts.some(account => account.id === cashAccountId))) {
    alert("Select a valid cash or bank account used to pay this supplier.");
    return;
  }
  if (paymentStatus === "on_credit" && !purchaseAccounts.some(account => account.code === "2000")) {
    alert("Accounts Payable account (code 2000) is missing from the Chart of Accounts.");
    return;
  }
  const supplierName = restockSupplier.value.trim();
  if (!supplierName) {
    alert("Type or select a supplier.");
    return;
  }
  const supplierEmail = restockSupplierEmail.value.trim();
  if (supplierEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supplierEmail)) {
    alert("Enter a valid supplier email address.");
    return;
  }
  restockSubmissionInProgress = true;
  restockSaveBtn.disabled = true;
  restockMessage.textContent = "Recording stock purchase…";
  restockMessage.dataset.tone = "info";
  try {
  let supplier = allSuppliers.find(item => item.id === supplierName || item.name.toLowerCase() === supplierName.toLowerCase());
  if (!supplier) {
    const { data: createdSupplier, error: supplierError } = await supabase.from("suppliers")
      .insert([{ name: supplierName, email: supplierEmail || null }])
      .select("id, name, email")
      .single();
    if (supplierError) {
      restockMessage.textContent = `Couldn't add supplier: ${supplierError.message}`;
      restockMessage.dataset.tone = "error";
      return;
    }
    supplier = createdSupplier;
    allSuppliers.push(supplier);
    document.getElementById("restock-supplier-options").insertAdjacentHTML("beforeend", `<option value="${escapeHtml(supplier.name)}"></option>`);
  } else if (supplierEmail && !supplier.email) {
    const { error: emailError } = await supabase.from("suppliers").update({ email: supplierEmail }).eq("id", supplier.id);
    if (emailError) {
      restockMessage.textContent = `Couldn't save supplier email: ${emailError.message}`;
      restockMessage.dataset.tone = "error";
      return;
    }
    supplier.email = supplierEmail;
  }
  const purchase = await createShopPurchase({
    part, quantity, unitCost, supplierId: supplier.id, paymentStatus,
    cashAccountId, purchaseDate: new Date().toISOString().slice(0, 10),
  });
  if (purchase.error) {
    restockMessage.textContent = `Failed to record purchase: ${purchase.error.message}`;
    restockMessage.dataset.tone = "error";
    return;
  }

  const purchasedPartName = part.name;
  closeRestockModal();
  await loadParts();
  await loadRestocks();
  showPurchasePrintChoice({
    partName: purchasedPartName,
    quantity,
    unitCost,
    supplierName: supplier.name,
    invoiceNumber: purchase.invoiceNumber,
    date: new Date().toLocaleDateString(),
    total: quantity * unitCost,
  });
  } catch (error) {
    console.error("Couldn't complete shop restock:", error);
    restockMessage.textContent = `Couldn't complete the purchase: ${error.message || String(error)}. Check the restock history before retrying.`;
    restockMessage.dataset.tone = "error";
  } finally {
    restockSubmissionInProgress = false;
    restockSaveBtn.disabled = false;
  }
});

async function checkStockAdjustmentAvailability() {
  const { error } = await supabase.from("stock_adjustments").select("id").limit(0);
  const role = String(document.body.dataset.role || "").toLowerCase();
  stockAdjustmentsAvailable = !error && ["super_admin", "accounting"].includes(role);
  if (error && !["PGRST205", "42P01"].includes(error.code)) {
    console.warn("Audited stock adjustments are not available to this account:", error.message);
  }
}

// ---- Audited stock adjustments ----
function openStockAdjustment(part) {
  if (!stockAdjustmentModal) return;
  currentAdjustmentPart = part;
  stockAdjustmentPartName.textContent = part.name;
  stockAdjustmentCurrent.textContent = String(Number(part.quantity_in_stock || 0));
  stockAdjustmentDelta.value = "";
  stockAdjustmentReason.value = "";
  stockAdjustmentReference.value = "";
  stockAdjustmentMessage.textContent = "";
  stockAdjustmentMessage.dataset.tone = "";
  stockAdjustmentSave.disabled = false;
  stockAdjustmentModal.classList.remove("hidden");
  stockAdjustmentModal.style.display = "flex";
  stockAdjustmentDelta.focus();
}

function closeStockAdjustment() {
  if (!stockAdjustmentModal) return;
  stockAdjustmentModal.classList.add("hidden");
  stockAdjustmentModal.style.display = "none";
  currentAdjustmentPart = null;
}

stockAdjustmentCancel?.addEventListener("click", closeStockAdjustment);
stockAdjustmentModal?.addEventListener("click", event => {
  if (event.target === stockAdjustmentModal) closeStockAdjustment();
});
stockAdjustmentSave?.addEventListener("click", async () => {
  if (!currentAdjustmentPart || stockAdjustmentInProgress) return;
  const delta = Number(stockAdjustmentDelta.value);
  const reason = stockAdjustmentReason.value.trim();
  if (!Number.isInteger(delta) || delta === 0) {
    stockAdjustmentMessage.textContent = "Enter a non-zero whole-number adjustment.";
    stockAdjustmentMessage.dataset.tone = "error";
    return;
  }
  if (!reason) {
    stockAdjustmentMessage.textContent = "A reason is required for every stock adjustment.";
    stockAdjustmentMessage.dataset.tone = "error";
    stockAdjustmentReason.focus();
    return;
  }
  stockAdjustmentInProgress = true;
  stockAdjustmentSave.disabled = true;
  stockAdjustmentMessage.textContent = "Recording stock adjustment…";
  stockAdjustmentMessage.dataset.tone = "info";
  try {
    const { data, error } = await supabase.rpc("adjust_part_stock", {
      p_part_id: currentAdjustmentPart.id,
      p_quantity_delta: delta,
      p_reason: reason,
      p_reference: stockAdjustmentReference.value.trim() || null,
    });
    if (error) throw error;
    if (!data?.adjustment_id) throw new Error("The database did not confirm the stock adjustment.");
    closeStockAdjustment();
    await loadParts();
    await loadQuickSaleData();
    window.dispatchEvent(new CustomEvent("apr:stock-adjusted", { detail: data }));
  } catch (error) {
    console.error("Stock adjustment failed:", error);
    stockAdjustmentMessage.textContent = error.message || "Stock adjustment failed.";
    stockAdjustmentMessage.dataset.tone = "error";
  } finally {
    stockAdjustmentInProgress = false;
    if (currentAdjustmentPart) stockAdjustmentSave.disabled = false;
  }
});

// ---- Edit modal ----
function openEditModal(part) {
  if (!editModal) return;
  currentEditId = part.id;
  editName.value = part.name;
  editPartNumber.value = part.part_number || "";
  editDescription.value = part.description || "";
  editCategory.value = PART_CATEGORIES.includes(part.category) ? part.category : "Other";
  editMinimumStock.value = part.minimum_stock || 0;
  editCost.value = part.cost_price;
  editVatRate.value = String(BUSINESS_VAT_REGISTERED ? BUSINESS_VAT_RATE : 0);
  editPrice.value = Number(part.selling_price || 0).toFixed(2);
  const markup = Number(part.cost_price) > 0
    ? ((Number(part.selling_price) / Number(part.cost_price) - 1) * 100)
    : MARKUP_RATE * 100;
  document.getElementById("edit-part-markup-rate").value = Math.max(0, markup).toFixed(1);

  editModal.classList.remove("hidden");
  editModal.style.display = "flex";
}

function closeEditModal() {
  if (!editModal) return;
  editModal.classList.add("hidden");
  editModal.style.display = "none";
  currentEditId = null;
}

if (editCancelBtn) editCancelBtn.addEventListener("click", (e) => { e.preventDefault(); closeEditModal(); });
if (editModal) editModal.addEventListener("click", (e) => { if (e.target === editModal) closeEditModal(); });

document.getElementById("part-cost")?.addEventListener("input", () => {
  updateSellingPrice(document.getElementById("part-cost"), document.getElementById("part-price"), document.getElementById("part-markup-rate"), vatRate);
});
document.getElementById("part-markup-rate")?.addEventListener("input", () => {
  updateSellingPrice(document.getElementById("part-cost"), document.getElementById("part-price"), document.getElementById("part-markup-rate"), vatRate);
});
document.getElementById("part-price")?.addEventListener("input", () => {
  updateMarkupFromPrice(document.getElementById("part-cost"), document.getElementById("part-price"), document.getElementById("part-markup-rate"), vatRate);
});
vatRate?.addEventListener("change", () => updateSellingPrice(document.getElementById("part-cost"), document.getElementById("part-price"), document.getElementById("part-markup-rate"), vatRate));
editCost?.addEventListener("input", () => updateSellingPrice(editCost, editPrice, document.getElementById("edit-part-markup-rate"), editVatRate));
document.getElementById("edit-part-markup-rate")?.addEventListener("input", () => updateSellingPrice(editCost, editPrice, document.getElementById("edit-part-markup-rate"), editVatRate));
editPrice?.addEventListener("input", () => updateMarkupFromPrice(editCost, editPrice, document.getElementById("edit-part-markup-rate"), editVatRate));
editVatRate?.addEventListener("change", () => updateSellingPrice(editCost, editPrice, document.getElementById("edit-part-markup-rate"), editVatRate));

if (editSaveBtn) editSaveBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (!currentEditId) return;
  const { data: updatedRows, error } = await supabase.from("parts").update({
    name: editName.value.trim(),
    part_number: editPartNumber.value.trim() || null,
    description: editDescription.value.trim() || null,
    category: editCategory.value,
    minimum_stock: Number(editMinimumStock.value) || 0,
    cost_price: parseFloat(editCost.value) || 0,
    selling_price: Number(editPrice.value),
    vat_rate: Number(editVatRate.value),
  }).eq("id", currentEditId).select();

  if (error) { alert("Failed to update part: " + error.message); return; }
  if (!updatedRows || updatedRows.length === 0) {
    alert("No part was updated — it may have been deleted. Refreshing the list.");
    closeEditModal();
    await loadParts();
    return;
  }

  closeEditModal();
  await loadParts();
  await loadQuickSaleData();
});

async function deletePart(partId, partName) {
  if (!(await confirmTypedDelete(`"${partName}"`))) return false;
  const { data, error } = await supabase.from("parts").delete().eq("id", partId).select("id").maybeSingle();
  if (error) {
    alert(error.code === "23503"
      ? "Failed to delete part because purchasing history still references it. Apply supabase/migrations/part-history-delete.sql first; it keeps historical purchase records and their part names."
      : "Failed to delete part: " + error.message);
    return false;
  }
  if (!data) {
    alert("No part was deleted. It may already have been removed or you may not have permission.");
    return false;
  }
  return true;
}

if (editDeleteBtn) editDeleteBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (!currentEditId) return;
  const partId = currentEditId;
  const part = allPartsData.find(item => item.id === partId);
  if (!await deletePart(partId, part?.name || "this part")) return;
  closeEditModal();
  await loadParts();
  await loadQuickSaleData();
});

if (form) form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (partSubmissionInProgress) return;
  partSubmissionInProgress = true;
  const submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  try {
  const quantity = parseInt(document.getElementById("part-qty").value, 10) || 0;
  const unitCost = parseFloat(document.getElementById("part-cost").value) || 0;
  const sellingPrice = Number(document.getElementById("part-price").value);
  const partName = document.getElementById("part-name").value.trim();
  if (!Number.isInteger(quantity) || quantity < 0 || !partName) { alert("Enter a part name and a valid opening quantity."); return; }
  if (!Number.isFinite(sellingPrice) || sellingPrice < 0) { alert("Enter a valid selling price."); return; }
  const { data: newPart, error } = await supabase.from("parts").insert([{
    name: partName,
    part_number: document.getElementById("part-number").value.trim() || null,
    description: document.getElementById("part-description").value.trim() || null,
    category: document.getElementById("part-category").value,
    quantity_in_stock: quantity,
    minimum_stock: Number(document.getElementById("part-minimum-stock").value) || 0,
    cost_price: unitCost,
    selling_price: sellingPrice,
    vat_rate: Number(vatRate.value),
  }]).select("id").single();

  if (error) { alert("Failed to add part: " + error.message); return; }
  form.reset();
  vatRate.value = String(BUSINESS_VAT_REGISTERED ? BUSINESS_VAT_RATE : 0);
  document.getElementById("part-markup-rate").value = (MARKUP_RATE * 100).toFixed(1);
  updateSellingPrice(document.getElementById("part-cost"), document.getElementById("part-price"), document.getElementById("part-markup-rate"), vatRate);
  await loadParts();
  await loadQuickSaleData();
  } finally {
    partSubmissionInProgress = false;
    if (submitButton) submitButton.disabled = false;
  }
});

// ---- Quick Sale: a walk-in counter sale, reusing the same
// sales_orders/sales_order_items/receipts infrastructure as the full
// Quotations flow — just reached through one fast form instead of the
// draft → amend → confirm sequence. This is also where stock actually
// gets deducted for a sale, which the regular Sales Order confirmation
// flow currently does NOT do (a pre-existing gap, fixed here for this
// path at least). ----
let quickSaleParts = [];
let quickSaleSalespeople = [];
let quickSaleCustomers = [];
let quickSaleCart = new Map();
let pendingQuickSaleKey = null;
let pendingQuickSaleFingerprint = null;

function createQuickSaleRequestKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

function zimbabweBusinessDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

async function loadQuickSaleCustomers() {
  const customers = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from("customers")
      .select("id, full_name, phone")
      .is("deleted_at", null)
      .order("full_name")
      .range(offset, offset + 999);
    if (error) return { data: null, error };
    customers.push(...(data || []));
    if (!data || data.length < 1000) return { data: customers, error: null };
  }
}

async function loadQuickSaleData() {
  const [partsResult, peopleResult, customerResult] = await Promise.all([
    supabase.from("parts").select("id, name, part_number, description, category, selling_price, quantity_in_stock").order("name"),
    supabase.from("technician_directory").select("id, full_name").eq("is_active", true).order("full_name"),
    loadQuickSaleCustomers(),
  ]);
  const { data: partsData, error: partsError } = partsResult;
  const { data: peopleData, error: peopleError } = peopleResult;
  const { data: customerData, error: customerError } = customerResult;
  if (partsError) {
    const message = document.getElementById("quick-sale-message");
    message.textContent = `Couldn't load products: ${partsError.message}`;
    message.dataset.tone = "error";
    console.error("Couldn't load Quick Sale products:", partsError);
    return;
  }
  if (peopleError) console.error("Couldn't load salespeople:", peopleError);
  if (customerError) {
    const message = document.getElementById("quick-sale-message");
    message.textContent = `Couldn't load registered customers: ${customerError.message}`;
    message.dataset.tone = "error";
    console.error("Couldn't load Quick Sale customers:", customerError);
  }
  quickSaleParts = partsData || [];
  quickSaleSalespeople = peopleData || [];
  quickSaleCustomers = customerData || [];

  const categoryFilter = document.getElementById("quick-sale-category");
  if (categoryFilter) {
    const selectedCategory = categoryFilter.value;
    const categories = [...new Set(quickSaleParts.map(part => String(part.category || "").trim()).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right));
    categoryFilter.innerHTML = `<option value="">All categories</option>${categories.map(category =>
      `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
    ).join("")}`;
    if (categories.includes(selectedCategory)) categoryFilter.value = selectedCategory;
  }

  const salespersonSelect = document.getElementById("quick-sale-salesperson");
  if (salespersonSelect) {
    salespersonSelect.innerHTML = `<option value="">No salesperson — no commission</option>` + quickSaleSalespeople.map(s => `<option value="${s.id}">${escapeHtml(s.full_name)}</option>`).join("");
  }
  const customerSelect = document.getElementById("quick-sale-customer-id");
  if (customerSelect) {
    customerSelect.innerHTML = `<option value="">Walk-in / no account</option>` + quickSaleCustomers.map(customer =>
      `<option value="${escapeHtml(customer.id)}">${escapeHtml(customer.full_name)}${customer.phone ? ` · ${escapeHtml(customer.phone)}` : ""}</option>`
    ).join("");
  }
  renderQuickSaleCatalog();
  renderQuickSaleCart();
  updateQuickSaleTotal();
}

function addQuickSalePart(partId) {
  const part = quickSaleParts.find(item => item.id === partId);
  if (!part || Number(part.quantity_in_stock || 0) < 1) return;
  const nextQuantity = (quickSaleCart.get(partId) || 0) + 1;
  if (nextQuantity > Number(part.quantity_in_stock || 0)) {
    const message = document.getElementById("quick-sale-message");
    message.textContent = `Only ${part.quantity_in_stock} ${part.name} available in stock.`;
    message.dataset.tone = "error";
    return;
  }
  quickSaleCart.set(partId, nextQuantity);
  document.getElementById("quick-sale-message").textContent = "";
  renderQuickSaleCart();
  updateQuickSaleTotal();
  renderQuickSaleCatalog();
}

function renderQuickSaleCart() {
  const cart = document.getElementById("quick-sale-items");
  if (!cart) return;
  const entries = [...quickSaleCart.entries()];
  if (!entries.length) {
    cart.innerHTML = '<p class="quick-sale-empty">No items yet. Choose a part to begin.</p>';
    return;
  }
  cart.innerHTML = entries.map(([partId, quantity]) => {
    const part = quickSaleParts.find(item => item.id === partId);
    if (!part) return "";
    return `
      <div class="quick-sale-line" data-part-id="${escapeHtml(part.id)}">
        <div class="quick-sale-line-head">
          <span><b>${escapeHtml(part.name)}</b><small>${escapeHtml(part.part_number || "No part number")}</small></span>
          <button type="button" class="btn quick-sale-remove" data-quick-sale-remove aria-label="Remove ${escapeHtml(part.name)}"><i data-lucide="trash-2"></i></button>
        </div>
        <div class="quick-sale-line-fields">
          <div class="field"><label>Qty</label><input type="number" min="1" step="1" value="${quantity}" required aria-label="Quantity of ${escapeHtml(part.name)}"></div>
          <div class="field"><label>Unit price</label><input type="number" min="0.01" step="0.01" value="${Number(part.selling_price || 0).toFixed(2)}" readonly required aria-label="Unit price of ${escapeHtml(part.name)}"></div>
          <div class="field"><label>Line total</label><output>${formatMoney(Number(part.selling_price || 0) * quantity)}</output></div>
        </div>
      </div>`;
  }).join("");
  if (window.lucide) lucide.createIcons();
}

function normalizeProductSearch(value) {
  return String(value || "").toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function spellingDistance(left, right, maxDistance) {
  if (Math.abs(left.length - right.length) > maxDistance) return maxDistance + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
    const current = [leftIndex];
    let rowMinimum = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
      const cost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      const distance = Math.min(
        previous[rightIndex] + 1,
        current[rightIndex - 1] + 1,
        previous[rightIndex - 1] + cost,
      );
      current.push(distance);
      rowMinimum = Math.min(rowMinimum, distance);
    }
    previous = current;
  }
  return previous[right.length];
}

function productSearchScore(query, part) {
  const name = normalizeProductSearch(part.name);
  const partNumber = normalizeProductSearch(part.part_number);
  const description = normalizeProductSearch(part.description);
  const category = normalizeProductSearch(part.category);
  const searchable = `${name} ${partNumber} ${description} ${category}`;
  if (searchable.includes(query)) return 0;
  const queryWords = query.split(" ").filter(Boolean);
  const nameWords = name.split(" ");
  const numberWords = partNumber.split(" ");
  const descriptionWords = description.split(" ");
  const categoryWords = category.split(" ");
  let score = 0;
  for (const word of queryWords) {
    if (searchable.split(" ").some(candidate => candidate.startsWith(word))) {
      score += 1;
      continue;
    }
    const maxDistance = word.length < 4 ? 0 : Math.min(2, Math.floor(word.length / 4));
    if (!maxDistance) return Infinity;
    const distance = Math.min(...[...nameWords, ...numberWords, ...descriptionWords, ...categoryWords]
      .filter(candidate => Math.abs(candidate.length - word.length) <= maxDistance)
      .map(candidate => spellingDistance(word, candidate, maxDistance)));
    if (!Number.isFinite(distance) || distance > maxDistance) return Infinity;
    score += 2 + distance;
  }
  return score;
}

function renderQuickSaleCatalog() {
  const container = document.getElementById("quick-sale-products");
  if (!container) return;
  const query = normalizeProductSearch(document.getElementById("quick-sale-search")?.value || "");
  const category = document.getElementById("quick-sale-category")?.value || "";
  const matches = quickSaleParts
    .filter(part => !category || String(part.category || "").trim() === category)
    .map(part => ({ part, score: query ? productSearchScore(query, part) : 0 }))
    .filter(match => Number.isFinite(match.score))
    .sort((left, right) => left.score - right.score || left.part.name.localeCompare(right.part.name))
    .map(match => match.part);
  const visibleMatches = query
    ? matches.slice(0, 3)
    : matches.filter(part => Number(part.quantity_in_stock || 0) > 0).slice(0, 3);
  if (!visibleMatches.length) {
    container.innerHTML = query
      ? '<p class="quick-sale-empty">No parts match that search.</p>'
      : '<p class="quick-sale-empty">No products currently in stock in this category.</p>';
    return;
  }
  container.innerHTML = visibleMatches.map(part => {
    const stock = Number(part.quantity_in_stock || 0);
    const inCart = quickSaleCart.get(part.id) || 0;
    const stockClass = stock < 1 ? "out" : stock <= 3 ? "low" : "";
    const stockLabel = stock < 1 ? "Out of stock" : stock <= 3 ? `Low stock · ${stock}` : `${stock} in stock`;
    return `
      <button type="button" class="quick-sale-product-card" data-quick-sale-part-id="${escapeHtml(part.id)}" ${stock < 1 ? "disabled" : ""} aria-label="Add ${escapeHtml(part.name)} to sale">
        <b>${escapeHtml(part.name)}</b>
        <small>${escapeHtml(part.part_number || part.category || "Part")}</small>
        <span class="stock ${stockClass}">${stockLabel}</span>
        <strong>${formatMoney(Number(part.selling_price || 0))}</strong>
        ${inCart ? `<span class="add-hint">${inCart}</span>` : '<span class="add-hint" aria-hidden="true">+</span>'}
      </button>`;
  }).join("");
}

function updateQuickSaleTotal() {
  const rows = [...document.querySelectorAll("#quick-sale-items .quick-sale-line")];
  const subtotal = roundMoney(rows.reduce((sum, row) => {
    const quantity = Number(row.querySelector('input[type="number"][step="1"]').value) || 0;
    const price = Number(row.querySelector('input[type="number"][step="0.01"]').value) || 0;
    const lineTotal = roundMoney(quantity * price);
    row.querySelector("output").textContent = formatMoney(lineTotal);
    return sum + lineTotal;
  }, 0));
  const discountInput = document.getElementById("quick-sale-discount");
  const discount = Math.max(0, Number(discountInput?.value) || 0);
  const total = roundMoney(Math.max(0, subtotal - discount));
  const itemCount = rows.reduce((sum, row) => sum + (Number(row.querySelector('input[type="number"][step="1"]').value) || 0), 0);
  const countLabel = document.getElementById("quick-sale-cart-count");
  if (countLabel) countLabel.textContent = `${itemCount} item${itemCount === 1 ? "" : "s"}`;
  document.getElementById("quick-sale-total").innerHTML = `Subtotal ${formatMoney(subtotal)} <span aria-hidden="true">−</span> Discount ${formatMoney(discount)} <strong>Total ${formatMoney(total)}</strong>`;
}
document.getElementById("quick-sale-search")?.addEventListener("input", renderQuickSaleCatalog);
document.getElementById("quick-sale-products")?.addEventListener("click", event => {
  const card = event.target.closest("[data-quick-sale-part-id]");
  if (card && !card.disabled) addQuickSalePart(card.dataset.quickSalePartId);
});
document.getElementById("quick-sale-items")?.addEventListener("click", event => {
  const remove = event.target.closest("[data-quick-sale-remove]");
  if (!remove) return;
  const row = remove.closest(".quick-sale-line");
  if (row) quickSaleCart.delete(row.dataset.partId);
  renderQuickSaleCart();
  updateQuickSaleTotal();
  renderQuickSaleCatalog();
});
document.getElementById("quick-sale-items")?.addEventListener("input", event => {
  if (!event.target.matches('input[type="number"][step="1"]')) return;
  const row = event.target.closest(".quick-sale-line");
  const quantity = Number(event.target.value) || 0;
  if (row) {
    if (quantity > 0) quickSaleCart.set(row.dataset.partId, quantity);
    else quickSaleCart.delete(row.dataset.partId);
  }
  updateQuickSaleTotal();
  renderQuickSaleCatalog();
});
document.getElementById("quick-sale-discount")?.addEventListener("input", updateQuickSaleTotal);
document.getElementById("quick-sale-category")?.addEventListener("change", renderQuickSaleCatalog);

document.getElementById("quick-sale-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = document.getElementById("quick-sale-message");
  const salespersonId = document.getElementById("quick-sale-salesperson").value || null;
  const customerId = document.getElementById("quick-sale-customer-id").value || null;
  const selectedCustomer = quickSaleCustomers.find(customer => customer.id === customerId);
  const customerName = selectedCustomer?.full_name || document.getElementById("quick-sale-customer").value.trim() || "Walk-in Sale";
  const lines = [...document.querySelectorAll("#quick-sale-items .quick-sale-line")].map(row => {
    const partId = row.dataset.partId;
    const part = quickSaleParts.find(item => item.id === partId);
    return {
      part,
      quantity: Number(row.querySelector('input[type="number"][step="1"]').value),
      price: Number(row.querySelector('input[type="number"][step="0.01"]').value),
    };
  });
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + roundMoney(line.quantity * line.price), 0));
  const discount = Number(document.getElementById("quick-sale-discount").value);
  const paymentMethod = document.getElementById("quick-sale-payment-method").value;
  if (!lines.length || lines.some(line => !line.part || !Number.isInteger(line.quantity) || line.quantity < 1 || !Number.isFinite(line.price) || line.price <= 0)) {
    message.textContent = "Choose a product and enter a valid quantity and selling price for every line.";
    message.dataset.tone = "error";
    return;
  }
  if (!Number.isFinite(discount) || discount < 0 || discount >= subtotal) {
    message.textContent = "Enter a discount of $0 or more that is less than the sale subtotal.";
    message.dataset.tone = "error";
    return;
  }
  if (paymentMethod === "Credit" && !selectedCustomer) {
    message.textContent = "Choose a registered customer before completing a credit sale.";
    message.dataset.tone = "error";
    return;
  }
  if (customerId && !selectedCustomer) {
    message.textContent = "The selected customer is no longer available. Refresh the customer list and try again.";
    message.dataset.tone = "error";
    return;
  }
  const quantitiesByPart = new Map();
  lines.forEach(line => quantitiesByPart.set(line.part.id, (quantitiesByPart.get(line.part.id) || 0) + line.quantity));
  for (const [partId, quantity] of quantitiesByPart) {
    const part = quickSaleParts.find(item => item.id === partId);
    if (quantity > Number(part.quantity_in_stock || 0)) {
      message.textContent = `Only ${part.quantity_in_stock} of ${part.name} in stock; the cart needs ${quantity}.`;
      message.dataset.tone = "error";
      return;
    }
  }

  const button = document.querySelector('#quick-sale-form button[type="submit"]');
  button.disabled = true;
  message.textContent = "Processing sale…";
  message.dataset.tone = "info";
  try {
    const rate = await getRate();
    const checkoutArgs = {
      p_customer_id: customerId,
      p_customer_name: customerName,
      p_salesperson_id: salespersonId,
      p_usd_to_zig_rate: rate,
      p_discount_usd: discount,
      p_payment_method: paymentMethod,
      p_payment_date: zimbabweBusinessDate(),
      p_items: lines.map(line => ({
        part_id: line.part.id,
        quantity: line.quantity,
        unit_price_usd: roundMoney(line.price),
      })),
    };
    const fingerprint = JSON.stringify(checkoutArgs);
    if (!pendingQuickSaleKey || pendingQuickSaleFingerprint !== fingerprint) {
      pendingQuickSaleKey = createQuickSaleRequestKey();
      pendingQuickSaleFingerprint = fingerprint;
    }

    let { data: order, error } = await supabase.rpc("complete_quick_sale_idempotent", {
      p_idempotency_key: pendingQuickSaleKey,
      ...checkoutArgs,
    });
    // Keep compatibility with databases that have not yet received the
    // idempotency migration. Do not fall back for timeouts or other errors:
    // the server may already have committed that request.
    const missingIdempotencyRpc = error && (
      ["PGRST202", "42883"].includes(String(error.code || ""))
      || /complete_quick_sale_idempotent.*(not found|does not exist)|could not find the function/i.test(error.message || "")
    );
    if (missingIdempotencyRpc) {
      ({ data: order, error } = await supabase.rpc("complete_quick_sale", checkoutArgs));
    }
    if (error) throw new Error(error.message);
    if (!order?.id) throw new Error("The sale could not be confirmed. Refresh the sales history before trying again.");
    pendingQuickSaleKey = null;
    pendingQuickSaleFingerprint = null;
    if (paymentMethod === "Credit") {
      window.location.href = "ledger.html#customer-accounts";
    } else {
      window.location.href = `receipts.html?order=${encodeURIComponent(order.id)}&from=shop`;
    }
  } catch (error) {
    console.error("Quick Sale failed:", error);
    message.textContent = error.message || "The sale could not be completed. Please verify the sale history before retrying.";
    message.dataset.tone = "error";
    button.disabled = false;
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  await loadBusinessTaxProfile();
  await loadMarkupRate();
  await loadSuppliersIntoSelect();
  await checkStockAdjustmentAvailability();
  await loadParts();
  loadRestocks();
  renderTopSellers();
  loadQuickSaleData();
  loadSalesAnalysis();
});