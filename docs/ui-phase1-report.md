# Phase 1 report: application-wide UX/UI foundation

Branch: `phase1-ux-foundation`, based on `main` at `cb17b58`. The Stage 1 audit is in [`ui-audit-phase1.md`](ui-audit-phase1.md).

## 1. Files inspected

- **Pages:** every authenticated page (`index.html`, all 19 under `pages/`), plus `login.html`, `portal.html` and `pages/reset-password.html`.
- **Stylesheets:** all 20 in `css/`, plus the inline `<style>` blocks in every page.
- **Shell scripts:** `glass-app-shell.js`, `repair-pages-navigation.js`, `theme.js`, `notifications.js`, `dashboard-search.js`, `dialogs.js`, `auth.js`, `profile.js`.
- **Scripts that inject styles:** `customer-credit.js`, `credit-vouchers.js`, `in-page-preview-modal.js`, `access-control.js`, `toast.js`, `pwa.js`, `connectionManager.js`.
- **Build, test and CI:** `sw.js`, `package.json`, the Playwright and Vitest configs, and the GitHub workflows.

## 2. Files modified

### Rewritten as the single source of truth

| File | Now holds |
|---|---|
| `css/theme-tokens.css` | Every token: palette, spacing, radius, type, z-index, motion |
| `css/glass-app-shell.css` | The only stylesheet for the shared header, sidebar and drawer |
| `js/glass-app-shell.js` | The shell markup and behaviour |

### Edited

- `css/marva-reskin.css`: now the shared component layer.
- `css/ui-consistency.css`, `css/system-neumorphism.css`, `css/repair-pages.css`, `css/mh-theme.css`: competing rules removed.
- `js/theme.js`, `js/settings.js`: system theme by default.
- `js/notifications.js`: the panel drops down from the header button and closes with Escape.
- `js/customer-credit.js`: injected control colours now use tokens. Only CSS strings changed.
- `js/repair-pages-navigation.js`: version strings only.
- All 19 authenticated pages: stylesheet links and versions, plus one field rule each.
- `sw.js`: precache list corrected and cache name bumped.

### New

- `js/modal-manager.js`: shared modal behaviour.
- `playwright.ui.config.js` and `tests/e2e/ui/**`: the UI regression suite.
- `docs/ui-audit-phase1.md` and this report.

### Deleted (checked first that nothing loads them)

| Files | Why |
|---|---|
| `css/workshop-buttons.css`, `css/glass-tiles.css`, `css/shop-neumorphism.css` | Competing button, chip and Shop-only design systems |
| `css/content-glass-system.css`, `css/dashboard-header.css`, `js/dashboard-header.js`, `js/header.js`, `js/sidebar.js` | No page loads them. The last two appeared only in the `sw.js` precache list |

### Size

- 58 files changed.
- Total CSS went from 14,048 to 12,567 lines.
- `!important` in the shared sheets (`marva-reskin.css` and `ui-consistency.css`) went from 1,166 to 625.

## 3. CSS conflicts found and resolved

1. **Three token sources.** `theme-tokens.css` and two blocks in `marva-reskin.css` defined the palette with different accents. Now `theme-tokens.css` is the only definition.
2. **The shell was styled in five places.** `glass-app-shell.css`, about 900 lines of `marva-reskin.css`, `system-neumorphism.css`, `shop-neumorphism.css` (Shop's sidebar looked different) and an inline block in Centric Intelligence. Now only `glass-app-shell.css` styles the shell. Global component rules exclude `#glass-app-chrome`.
3. **Four button systems on top of each other:** brushed steel, orange 3D, photo tiles and Marva. Now there is one base button, and variants change only `--btn-*` custom properties.
4. **Competing field styles.** `ui-consistency.css` (blue-slate), `system-neumorphism.css` (inset), `shop-neumorphism.css`, a hard-coded dark override, and an inline rule on each page that set a white border, invisible in light mode. All now use `--input-bg` and `--input-border`.
5. **The `.main` gutter was overridden twice with `!important`,** so content touched the right edge. Gutters and offsets now come only from the shell.
6. **Specificity traps.** Shared component exclusions now sit in `:where()`, so module sheets can still adjust layout without needing `!important`.
7. **Global motion kill.** `marva-reskin.css` disabled every transition, which froze the sidebar. Its selector now has zero specificity and excludes the shell. Reduced-motion users still get no motion.
8. `system-neumorphism.css` was linked twice in `index.html`.

## 4. Header changes

- **One header,** built by `js/glass-app-shell.js` and styled only by `glass-app-shell.css`.
- **Left:** navigation toggle, logo and name (shown when the sidebar is a rail or a drawer, so it isn't duplicated), and the current page as context ("Stock / Parts & Quick Sale").
- **Centre:** the existing search. `dashboard-search.js` and the Ctrl+S shortcut are unchanged.
- **Right:**
  - New job card: the primary action, in the accent colour
  - Shop shortcut
  - Theme toggle
  - Network status
  - **Notifications** (moved from the sidebar, with an unread badge)
  - **Account menu** (moved from the sidebar): name, email, role, Settings, Switch theme, Sign out
- **Dropdowns:** both menus open downward, right-aligned to their button, kept on screen. They close with Escape and outside click. The account menu supports arrow keys, Home and End. Focus returns to the button.
- **Small screens:** at 1024px and below the job card button becomes icon-only. At 600px and below, Shop and Theme move into the account menu. Nothing important is dropped.

## 5. Sidebar changes

- **Content kept as it was:** every module, route and role rule. The navigation data and role filtering are the same code.
- **Expanded (252px):** consistent 44px rows, group headings, and labels that truncate instead of wrapping.
- **Active page:** shown three ways: an accent bar, a tinted row, and heavier text. The link also carries `aria-current`.
- **Collapsed rail (72px):**
  - icons stay aligned
  - labels are hidden visually but remain the links' accessible names
  - a tooltip shows on hover and on keyboard focus
  - the active marker stays
  - the choice is remembered
- **Scrolling:** the navigation scrolls on its own when it is taller than the screen.
- **Tablet portrait and phone (900px and below):**
  - the sidebar becomes a drawer with a backdrop
  - opening it moves focus into it, and Tab stays inside
  - Escape closes it
  - background scrolling is locked
  - focus returns to the toggle
  - choosing a page closes it

## 6. Modal and overlay changes

- **Root cause of the sidebar covering modals:** `.main` had `z-index: 1`. That trapped every page modal underneath the shell (z-index 1500), even the Close Job modal at z-index 2147483000. The rule is removed, and the chrome wrapper no longer creates a stacking context.
- **Z-index scale**, as tokens:

  | Layer | Value |
  |---|---|
  | Header | 100 |
  | Drawer backdrop | 190 |
  | Sidebar | 200 |
  | Dropdowns | 300 |
  | Modal backdrop | 400 |
  | Modal | 410 |
  | Critical confirmations (close job, void receipt, void bill, credit action, technician re-confirm) | 500 |
  | Toasts and connection banners | 600 |

  Floating launchers sit at header level.
- **`js/modal-manager.js`** watches every `.modal-overlay` and the JS-built overlays. Pages still open and close modals exactly as before. The manager:
  - adds `role="dialog"`, `aria-modal` and `aria-labelledby` where the markup lacks them
  - moves focus to the first field, or to the dialog itself
  - keeps Tab inside the dialog
  - makes the shell inert and locks background scrolling
  - returns focus to the control that opened the dialog
- **Escape** presses only the dialog's own Cancel, Close, Done or Keep control, after giving the page's own Escape handler first chance. It never presses Save, Delete or Void. A dialog without a dismiss control ignores Escape.
- **Desktop:** dialogs are centred, 640px by default, and scroll inside. The action row stays pinned at the bottom.
- **Phones (600px and below):** dialogs become full-width bottom sheets that respect the safe area. Action buttons share the width.

## 7. Components standardised

| Component | Standard |
|---|---|
| Buttons | Primary (accent), secondary (default), ghost, destructive, success and warning; 44px; radius 10px; disabled, loading (`aria-busy`) and accent focus ring. Icon-only buttons are 36px or larger |
| Chips, tabs and segmented controls | One pill style, 36px; the pressed state is accent-tinted |
| Fields | Text, number, search, select, date and textarea; 44px (textarea 88px); radius 10px; focus ring, error state (`aria-invalid` / `:user-invalid`), disabled and read-only states, readable placeholder. Wrapped search boxes are one box |
| Cards and panels | One flat surface (`--surface`, a border, 14px radius, no shadow). A card inside a card steps down to `--surface-2`. Page-level wrappers, such as the Job Cards outer box, are no longer cards |
| Tables | Muted uppercase headings, 12px cell padding, row hover, numbers right-aligned in tabular figures, row actions kept together, empty states. Wide tables scroll horizontally; no columns were removed |
| Status badges | One pill with a leading dot, mapped to success, warning, danger, info and neutral tones for paid, completed, approved, pending, partial, unpaid, overdue, rejected, cancelled, voided, expired, draft, received and processing. The wording carries the meaning; colour reinforces it |
| Menus, popovers, toasts | One surface, 14px radius, dropdown layer |
| Page sub-navigation | Module tabs and Shop shortcuts become a single scrollable row on narrow screens |

## 8. Responsive issues fixed

- **Centric Intelligence overflowed sideways at 390px.** Its grid had no column template.
- **Dashboard From/To date inputs overflowed their card** on phones.
- **Header controls at 360–400px:** they now fit without overflow.
- **Content touched the right edge** on desktop: the gutter is restored.
- **Long dialogs** now fit the viewport and keep their actions reachable on phones.

All 19 pages were checked at 360px for elements past the right edge. Eight representative pages were checked at 1440, 1366, 1024, 768, 390 and 360px. No overflow was found, header items stay inside the header, and content never sits under the header or sidebar.

## 9. Accessibility improvements

- Visible 2px accent focus ring on every control.
- Accessible names for collapsed-rail links, with tooltips on focus.
- Account menu: `aria-haspopup="menu"`, `role="menu"`/`menuitem`, and arrow-key navigation.
- Notifications and drawer toggles keep `aria-expanded` in sync.
- Dialog semantics and focus management on every page modal.
- Focus is trapped and restored for both the drawer and dialogs.
- The notification button announces the unread count.
- Reduced motion is respected; forced-colours mode keeps the active marker.
- Light-theme field borders, previously invisible, are restored.
- Semantic colours were lifted for contrast on dark: warning `#E0B25F`, danger `#F07A72`, info `#8EB4F0`.

## 10. Tests executed

| Suite | Result |
|---|---|
| `npm run check:js` (syntax check of all 67 modules) | Pass |
| Existing Vitest tests (`business-tax`, `setup`): 5 tests | Pass* |
| CI "glass shell checks" (Centric Intelligence integration) | Pass |
| **New** `npm run test:ui`: 62 Playwright tests in `tests/e2e/ui/` | Pass* |
| Existing `npm run test:e2e` (login page on the deployed site) | Not run: needs the live URL and network. Login files are unchanged |

\* Network is off in this environment, so `vitest` and `@playwright/test` could not be installed. Both suites ran through a small local stand-in for their APIs, driving the same Chromium through Playwright. CI installs the real packages and runs both: `npm run test:ui` was added to `.github/workflows/playwright.yml`. Run them once there before merging.

The new UI suite runs against a local static server with a stubbed, signed-in Super Admin and no business data. It covers:

- header rendering on all 19 pages
- the page context
- account-menu position, Escape and arrow keys
- the notifications drop-down
- the active navigation state
- collapse and expand, with tooltips and persistence
- sidebar scrolling
- the mobile drawer: focus trap, Escape, backdrop, closing after navigation
- modal layering on 10 modals across 9 pages
- the z-index scale
- the drawer staying under a dialog
- modal keyboard behaviour
- Escape never voiding
- bottom-sheet layout on phones
- the six-width responsive checks
- palette tokens, button and field height and radius consistency, and the focus ring
- the system theme following the device
- critical workflows: new job card and back, Quick Sale controls, Receipts/Invoices switching, Settings, header search shortcut, theme toggle, sign out

## 11. Remaining issues and recommendations (not done in this phase)

- **Legacy markup and CSS still ship.** Every page still carries the old header, sidebar and bottom-nav markup, removed at runtime by `initializePageChrome()`. `style.css`, `mh-theme.css`, `repair-pages.css`, `dashboard-chrome.css` and the large inline `<style>` blocks (`receipts.html` 1,396 lines, `index.html` 1,076, `repairs.html` 751) still contain rules for it. Removing that markup and those rules page by page is the next clean-up.
- **Old-shell code still runs.** `js/repair-pages-navigation.js` still contains toolbar and sidebar-account code for the old shell (`ensureSidebarAccount`, `primaryLinks`, …). It has no visible effect any more, but it still runs.
- **Hard-coded dark palettes in scripts.** `customer-credit.js` and `credit-vouchers.js` still inject their own dark document colours. Only their controls were moved to tokens here. `marva-reskin.css` patches the light theme for them.
- **`!important` still in use.** `marva-reskin.css` still uses it (574 times), because the legacy page sheets do. As those sheets shrink, the flags can be dropped.
- **Page headings** still vary per module (26–28px Sora with different kicker treatments). They now use one font, but a shared page-header component would finish the job.
- **`pages/reset-password.html`** still loads the retired `dashboard-shell.css` and `dashboard-chrome.css`.
- **Existing bug, not fixed:** `js/theme.js` has a literal `\n` inside a comment that disables one legacy line. It has no effect with the new shell; behaviour was left unchanged.
- **Existing bug, not fixed:** with no data loaded, the dashboard throws `Cannot set properties of null (setting 'textContent')`. This happens on `main` too.

## 12. Confirmation: what was not changed

- No Supabase schema, migration, RPC, Edge Function, table or column was touched (`supabase/`, `schema.sql` and `server/` are unchanged).
- No financial calculation, accounting rule, transaction workflow, authentication, authorization or role rule was changed. `auth.js`, `profile.js`, `supabaseClient.js`, `business-tax.js`, `login.js` and every module's data code are byte-for-byte unchanged.
- The only JavaScript edits outside the shell are:
  - CSS strings in `customer-credit.js`
  - the default theme (`light` → `system`) and background colours in `theme.js` and `settings.js`
  - the notifications panel's position, aria state and Escape handling
- Every module, route and role-based navigation rule is kept. No feature was removed or replaced with a mockup.
- Page modals still open and close through their own handlers. The modal manager only adds focus, keyboard and layering behaviour.
