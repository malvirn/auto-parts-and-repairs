# Phase 2 — High-traffic module UX/UI repair

Branch: `phase2-module-ux` (based on `main` at 3fd26b4). One commit per module, plus a regression commit.

## Pages inspected

`index.html` (Dashboard), `pages/repairs.html` (Job Cards), `pages/checklist.html`, `pages/quotations.html`, `pages/receipts.html` (Receipts & Invoices), `pages/shop.html` (Parts & Quick Sale), `pages/customers.html`. Each was checked at 1440, 1366, 1024, 768, 390 and 360 px in the dark and light themes.

## Files modified

| Area | Files |
|---|---|
| Shared module layer (new) | `css/modules.css`, `js/form-ux.js`, `js/job-card-ux.js` |
| Shared components | `css/marva-reskin.css` (printable documents are no longer recoloured; more status words mapped to badge tones), `js/modal-manager.js` (asks before Escape discards edits), `js/progressive-lists.js` (bug fix), `js/glass-app-shell.js` and `js/repair-pages-navigation.js` (cache versions) |
| Dashboard | `index.html`, `js/analytics.js` |
| Job Cards | `pages/repairs.html` |
| Checklist | `pages/checklist.html`, `js/checklist.js`, `js/vehicle-inspection-diagram.js` |
| Quotations | `pages/quotations.html`, `js/quotations.js` |
| Receipts & Invoices | `pages/receipts.html`, `js/customer-credit.js` |
| Shop / Inventory | `pages/shop.html`, `js/shop.js` |
| Customers | `pages/customers.html`, `js/customers.js` |
| Tests | `tests/e2e/ui/modules.spec.js` (new), `tests/e2e/ui/support/*` (stub data, roles and chart capture) |
| Cache versions only | Other pages that load `marva-reskin.css`, `repair-pages-navigation.js` or `progressive-lists.js` now load `?v=phase2` |

## UX problems found and improvements made

**Dashboard.** The page opened on finance charts while today's work was further down, and a removed header element crashed the clock script. The page now opens on Daily Operations. Cards show placeholders while loading and an error message if loading fails. Money uses one format with thousands separators. Charts resize with the page, use theme colours, and say "Nothing to plot yet" when there is no data.

**Job Cards.** The builder was one long form with no sense of progress. It is now split into steps: Customer, Vehicle, Work, Parts and Progress. A step bar shows which steps are complete, and required fields show a message inline. The Save bar stays on screen. You are asked before leaving with unsaved changes. Board rows can be opened with the keyboard. The printed job card had white text on white, which is fixed.

**Checklist.** The tabs now show which one is selected. Required fields (customer, registration, checked by, fuel, odometer) are marked and explain what is missing. Saved checklists show Draft, Completed or Voided as a badge. Part condition is written as text, not only shown as a colour, and a broken photo falls back to the drawn part icon.

**Quotations.** The form is in numbered sections: customer, vehicle, work, parts, labour, then review and save. Labels that were hidden from view are now visible. Totals are right-aligned and the Save bar stays on screen. Statuses are shown as badges, and expired deposit windows are labelled. Fixed a bug where all quotation action rows were always shown and ignored pagination.

**Receipts & Invoices.** The invoice builder is grouped into Customer, Items and Terms, and line items have column headings. Each document in the list carries an Invoice or Receipt tag and a status badge (Paid, Unpaid, Part-paid, Refunded or Void), and opens from the keyboard. The credit-note and voucher tools use the theme colours and are hidden while you build or view a document.

**Shop / Inventory.**
- Stock status no longer relies on colour alone: catalogue rows say "Low stock" or "Out of stock", and the alert list says "Low" or "Out".
- Money is right-aligned in the monospace font with thousands separators.
- Description is still the first column, but the rows are now built in that order. Before, a separate script moved the column after loading, raced the bulk-select checkbox column, and left the headings out of line with the data.
- The model and part number share one column, and row actions are icon buttons with labels for screen readers and tooltips. The whole catalogue now fits a 1440 px laptop without sideways scrolling.
- Quick-sale tiles show price and stock state clearly, and the Add Part form marks its required fields.

**Customers.**
- The form is in two numbered groups: customer details and vehicle (optional). Required fields carry asterisks.
- Column widths now depend on the field rather than its position. The old position-based rules broke when the company fields were shown.
- A "Cancel edit" button that should have been hidden was showing; it is fixed.
- The directory shows each customer's phone, which can be tapped to call, and their number plates.
- Search also matches plates, with or without spaces, and shows "N of M match". When nothing matches, it says so and offers a Clear search button.
- The old navy colours are replaced with the theme colours.

## Responsive fixes

- No page-level sideways scrolling on any of the seven modules at any of the six widths, in either theme. One exception is intentional: the Shop quick-access link strip scrolls sideways on phones.
- Wide tables become labelled cards at 760 px and below.
- The Customers and Shop tables fit their container at 1024 and 768 px.
- Builders become a single column on small screens.
- Sticky action bars stay usable at 360 px.

## Tests and results

- UI suite (shell, modals, workflows, responsive/theme, modules): **88 passed, 0 failed**. This includes 26 new module tests and 3 role-visibility tests.
- Unit tests: **5 passed**. `check:js`: **69 modules OK**.
- Width and theme sweep of the seven modules: 0 px page overflow and no page errors. The only error seen is the stub's expected "exchange rate has not been set" message.
- How the tests were run: in a local harness with stubbed Supabase, no network, and a small stand-in for the Playwright runner. **They have not yet been run under the real `npm run test:ui` or against live data.**

## Outstanding problems

1. These changes have only been tested against stubbed data. Please click through on the live site before merging, especially Job Card save, Quick Sale checkout and invoice save, which have not been tested against live data.
2. In the light theme, the accent colour is the brown (#7A5230) from Phase 1, so primary buttons are brown in light mode. That is by design, but worth a look.
3. The Shop quick-access strip scrolls sideways on phones, with no visual hint that there is more.
4. Older pages outside these seven modules still use legacy inline styles. That is for Phase 3.

## Preserved (confirmed)

- No database schemas, migrations, Supabase tables, RPC functions or Edge Functions were changed.
- No Supabase query was added or changed.
- Authentication and role permissions are unchanged (`js/auth.js` is untouched). The workshop-role hiding rules were re-tested on Shop, Quotations and Job Cards.
- No accounting, financial or business calculation was changed: totals, VAT, margins and stock arithmetic are as before, and only how values are displayed changed. The only changes to `ledger.html` and `accounting.html` are cache version strings.
- No feature or workflow was removed. No mock data is used in the app, and no framework or dependency was added.
- One header, sidebar and modal system, as built in Phase 1.
