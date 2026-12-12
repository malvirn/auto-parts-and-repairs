/* Shared modal behaviour for every authenticated page.

   Pages keep opening and closing their own modals exactly as before (toggling
   .hidden, the hidden attribute, inline display, or adding/removing nodes).
   This module only watches for an overlay becoming visible and then adds the
   behaviour every dialog needs:
     - role="dialog" / aria-modal / aria-labelledby when the markup lacks them
     - focus moves into the dialog and Tab stays inside it
     - Escape presses the dialog's own Cancel / Close control (never Save,
       Delete or Void); dialogs without such a control ignore Escape, and a
       dialog whose fields were edited asks before discarding them
     - the page behind cannot scroll and the shared header/sidebar are inert
     - focus returns to the control that opened the dialog
   No business logic, data binding or event handler is replaced. */

const OVERLAYS = [
  ".modal-overlay",
  ".quotation-modal-overlay",
  ".customer-credit-confirm-overlay",
  ".centric-preview-backdrop",
  ".ci-detail-modal",
  ".dmg-sheet",
  ".dmg-lightbox",
  ".vi-part-dialog",
].join(",");

// Controls that only dismiss. Checked in this order inside the open dialog.
const DISMISS_SELECTORS = [
  "[data-modal-close]",
  "[data-close]",
  ".modal-close",
  ".ci-modal-close",
  'button[aria-label^="Close" i]',
  'button[id$="-close"]',
  'button[id$="-cancel"]',
];
const DISMISS_TEXT = /^(cancel|close|done|not now|keep bill|keep editing|back)$/i;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

const open = []; // stack of { overlay, dialog, trigger, baseline }

// Field values when a dialog opened, so an accidental Escape cannot throw away edits.
function fieldState(dialog) {
  return [...dialog.querySelectorAll("input, select, textarea")]
    .filter(el => el.type !== "file" && el.type !== "hidden")
    .map(el => (el.type === "checkbox" || el.type === "radio") ? String(el.checked) : el.value).join("\u0001");
}
let lastPointerTarget = null;

function isVisible(el) {
  if (!el.isConnected || el.hidden || el.classList.contains("hidden")) return false;
  const style = getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden";
}

function visibleFocusables(container) {
  return [...container.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
}

function dialogOf(overlay) {
  if (overlay.getAttribute("role") === "dialog" || overlay.getAttribute("role") === "alertdialog") return overlay;
  return overlay.querySelector(':scope > [role="dialog"], :scope > [role="alertdialog"], :scope > .modal, :scope > .ci-modal-card') || overlay.firstElementChild || overlay;
}

let idCounter = 0;
function describe(dialog) {
  if (!dialog.hasAttribute("role")) dialog.setAttribute("role", "dialog");
  if (!dialog.hasAttribute("aria-modal")) dialog.setAttribute("aria-modal", "true");
  if (!dialog.hasAttribute("aria-labelledby") && !dialog.hasAttribute("aria-label")) {
    const heading = dialog.querySelector("h1, h2, h3, h4, legend, .modal-title");
    if (heading) {
      if (!heading.id) heading.id = "apr-dialog-title-" + (++idCounter);
      dialog.setAttribute("aria-labelledby", heading.id);
    }
  }
  if (!dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
}

function dismissControl(dialog) {
  for (const selector of DISMISS_SELECTORS) {
    const match = [...dialog.querySelectorAll(selector)].find(el => !el.disabled && el.getClientRects().length);
    if (match) return match;
  }
  return [...dialog.querySelectorAll("button")].find(btn => !btn.disabled && btn.getClientRects().length && DISMISS_TEXT.test(btn.textContent.trim()));
}

function syncPageState() {
  const anyOpen = open.length > 0;
  document.documentElement.classList.toggle("apr-modal-open", anyOpen);
  document.body?.classList.toggle("apr-modal-open", anyOpen);
  const chrome = document.getElementById("glass-app-chrome");
  if (chrome) chrome.inert = anyOpen;
}

function onOpen(overlay) {
  const dialog = dialogOf(overlay);
  describe(dialog);
  const active = document.activeElement;
  const trigger = active && active !== document.body && !overlay.contains(active) ? active : lastPointerTarget;
  const entry = { overlay, dialog, trigger, baseline: null };
  open.push(entry);
  // Record the starting values after the page has filled the form.
  setTimeout(() => { entry.baseline = fieldState(dialog); }, 250);
  syncPageState();
  // Let the page's own code focus a field first; only step in if focus is still outside.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!isVisible(overlay) || overlay.contains(document.activeElement)) return;
    const field = visibleFocusables(dialog).find(el => el.matches("input, select, textarea, [contenteditable='true']"));
    (field || dialog).focus({ preventScroll: true });
  }));
}

function onClose(entry) {
  const index = open.indexOf(entry);
  if (index >= 0) open.splice(index, 1);
  syncPageState();
  const active = document.activeElement;
  const focusLost = !active || active === document.body || !active.isConnected || entry.overlay.contains(active);
  if (focusLost && entry.trigger && entry.trigger.isConnected && !open.length) {
    entry.trigger.focus({ preventScroll: true });
  }
}

let scheduled = false;
function evaluate() {
  scheduled = false;
  // Closed or removed overlays
  for (const entry of [...open]) {
    if (!isVisible(entry.overlay)) onClose(entry);
  }
  // Newly opened overlays, in document order
  document.querySelectorAll(OVERLAYS).forEach(overlay => {
    if (overlay.closest("[data-modal-manager='off']")) return;
    if (open.some(entry => entry.overlay === overlay)) return;
    if (isVisible(overlay)) onOpen(overlay);
  });
}
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(evaluate);
}

function topmost() {
  return open[open.length - 1] || null;
}

document.addEventListener("pointerdown", event => {
  const target = event.target.closest?.(FOCUSABLE);
  if (target && !target.closest(OVERLAYS)) lastPointerTarget = target;
}, true);

document.addEventListener("keydown", event => {
  const entry = topmost();
  if (!entry || !isVisible(entry.overlay)) return;

  if (event.key === "Tab") {
    const items = visibleFocusables(entry.dialog);
    if (!items.length) { event.preventDefault(); entry.dialog.focus(); return; }
    const first = items[0], last = items[items.length - 1];
    const inside = entry.dialog.contains(document.activeElement);
    if (!inside) { event.preventDefault(); first.focus(); }
    else if (event.shiftKey && (document.activeElement === first || document.activeElement === entry.dialog)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    return;
  }

  if (event.key === "Escape") {
    // Native <select> popups and IME composition use Escape themselves.
    if (event.isComposing || (document.activeElement?.tagName === "SELECT" && event.defaultPrevented)) return;
    // Give the page's own Escape handling the first chance, then dismiss if still open.
    setTimeout(async () => {
      if (!isVisible(entry.overlay) || topmost() !== entry) return;
      const control = dismissControl(entry.dialog);
      if (!control) return;
      const edited = entry.baseline !== null && fieldState(entry.dialog) !== entry.baseline;
      if (edited) {
        const ask = window.aprConfirm || (message => Promise.resolve(window.confirm(message)));
        const discard = await ask("You have changes in this form that have not been saved.", { title: "Discard changes?", confirmLabel: "Discard changes", danger: true });
        if (!discard || !isVisible(entry.overlay)) return;
      }
      control.click();
    }, 0);
  }
});

const observer = new MutationObserver(schedule);
function start() {
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style", "open"] });
  evaluate();
}
if (document.body) start();
else document.addEventListener("DOMContentLoaded", start, { once: true });

export function openDialogs() { return open.map(entry => entry.overlay); }
