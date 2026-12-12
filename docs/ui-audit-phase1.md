# Phase 1 UI audit (Stage 1)

Audited on `main` at `cb17b58`. Every authenticated page was loaded in Chrome with a stubbed, signed-in Super Admin session, at 1440px and 390px wide, in dark and light themes. Supabase, Lucide and fonts were stubbed, so icons show as placeholders in the screenshots.

## How the shell works today

- **There is already one live header and sidebar.** `js/glass-app-shell.js` builds `#glass-header` and `#glass-sidebar` at runtime. `js/repair-pages-navigation.js` mounts it after the access check, and `js/theme.js` repaints a cached copy before first paint.
- **Legacy shells still ship on every page.** The static HTML still contains old `.sidebar`, `.app-header`, `.dashboard-topbar`, `.ftbar` and `.apr-bottom-nav` markup. `initializePageChrome()` deletes most of it at runtime. `.apr-bottom-nav` is not in that removal list. It is hidden only by CSS, in 5 pages.
- **The shell has three competing style layers:**
  - `css/glass-app-shell.css` sets one glass look, with an orange active state hardcoded as `rgba(220,101,15)`.
  - `css/marva-reskin.css` restyles the same `#glass-sidebar` and `#glass-header` with about 1,000 `!important` rules.
  - Inline `<style>` blocks in each page override both.

## Findings, by severity

### 1. The sidebar and header cover every page-level modal (critical)

`body.glass-app-shell .main { position: relative; z-index: 1 }` makes `.main` a stacking context. Every `.modal-overlay` inside `.main` is therefore capped at layer 1, under `#glass-app-chrome` (z-index 1500). It doesn't matter how high the modal's own z-index is: the Close Job modal uses 2147483000 and still loses.

These modals were measured with the sidebar and header painted above them:

| Page | Modals |
|---|---|
| Suppliers | supplier |
| Shop | restock, purchase print, edit part |
| Receipts | invoice payment, receipt edit, receipt void, credit action |
| Repairs | edit job, close job, WhatsApp |
| Payables | payment, void |
| Ledger | entry, quick-sale payment, job-part pricing, payment |
| Fixed Assets | dispose |
| Landed Cost | shipment |

Only the Quotations modals (moved to `<body>`) and the native `<dialog>` in `js/dialogs.js` render correctly.

### 2. Layering has no scale

There are 60+ distinct z-index values, from 1 to 2147483647: header 1520, sidebar 1530, drawer 1600, modals between 1000 and 10050, toasts at the 32-bit maximum. Overlays built in JS (`access-control.js`, `in-page-preview-modal.js`, `credit-vouchers.js`, `pwa.js`, `auth.js`) each pick their own value.

### 3. Modals have no shared behaviour

Each page opens and closes `.modal-overlay` by toggling `.hidden`. Nothing shared handles:

- moving focus into the modal, trapping it, or returning it to the trigger afterwards
- locking background scroll
- closing on Escape (only 6 modules handle it themselves)

### 4. The design tokens are overridden

- `theme-tokens.css` already holds the brief's palette: `#0A0A0A`, `#141414`, `#1C1C1C`, `#5FE0A0`, `#F5F5F5` and `#A3A3A3`.
- `marva-reskin.css` then redefines the tokens with a beige accent (`#E8E2D9`). This loses only because `theme-tokens.css` uses the more specific `:root[data-theme]` selector.
- The keyboard focus ring uses the warning colour at 42% opacity, not the accent.
- Primary buttons are the same colour as the surface behind them in both themes, so there is no visible primary action. The header "Job Card" button shows as near-white.
- There are no spacing, radius or z-index tokens.

### 5. Components are inconsistent

- **Button radius:** 999px, 9px and 10px on the same page.
- **Button height:** 40–42px, below the 44px touch target.
- **Input height:** 40, 42, 44 or 46px depending on the page.
- **Button variants:** `.btn--primary`, `.btn--danger`, `.btn-danger`, `quotation-btn--*` and `btn--button-7` overlap.
- **Nesting:** Job Cards and Shop nest a card inside a card inside a card.

### 6. Responsive problems seen at 390px

- Centric Intelligence: the metric cards overflow sideways.
- Dashboard: the From/To date inputs overflow their card.
- The module sub-nav chips are cut off without a visible scroll cue.

### 7. CSS weight

| Where | Lines | `!important` |
|---|---|---|
| `dashboard-chrome.css` | 1,499 | 1,781 |
| `marva-reskin.css` | 1,705 | 1,009 |
| `dashboard-shell.css` | 2,460 | 400 |
| `style.css` | 3,420 | 111 |
| Inline: `receipts.html` | 1,396 | 583 |
| Inline: `index.html` | 1,076 | 481 |
| Inline: `repairs.html` | 751 | 180 |

`system-neumorphism.css` is linked twice in `index.html`.

### 8. Files that are not loaded by any page

| File | Only referenced from |
|---|---|
| `css/content-glass-system.css` | nothing |
| `css/dashboard-header.css` | nothing |
| `css/dashboard-shell.css`, `css/dashboard-chrome.css` | `pages/reset-password.html` |
| `js/header.js`, `js/sidebar.js` | the `sw.js` precache list |
| `js/dashboard-header.js`, `js/credit-notes.js`, `js/unpriced-job-parts.js` | nothing |

### 9. Bugs outside the scope of the UI work

- `sw.js` precaches `/pages/analytics.html`, which does not exist. `cache.addAll` rejects when any one entry fails, so the offline cache never installs.
- In `js/theme.js`, a literal `\n` inside a comment turns the next statement into part of that comment.

## Plan for the following stages

1. Add spacing, radius, type and z-index tokens to `theme-tokens.css`. Strip the duplicate token block from `marva-reskin.css`.
2. Fix the stacking at its root:
   - remove the `.main` stacking context
   - put the shell on the z-index scale (header 100, sidebar 200, dropdowns 300)
   - lift modals to 400/410 and critical confirmations to 500
3. Add a small shared modal controller that watches `.modal-overlay` visibility. It will handle focus, Tab trapping, Escape (by clicking the modal's own close button), scroll lock and focus return. No page's open/close logic changes.
4. Give the shell sidebar accessible tooltips in the collapsed rail, Escape-to-close and scroll lock for the mobile drawer, and accent-based active states.
5. Add one shared component layer for buttons, inputs, cards, tables and status badges, built on the tokens, with 44px targets and a visible focus ring.
6. Fix the responsive overflows found above.
7. Add Playwright UI tests that run against a local server with the same Supabase stub.
