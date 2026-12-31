import supabase from "./supabaseClient.js";
import { initNetworkStatus } from "./network-status.js?v=icon-only-network-20261123";
import "./modal-manager.js?v=phase2";

const NAV = [
  { title: "Overview", items: [{ label: "Home", href: "index.html", icon: "house", page: "index", roles: ["super_admin"] }] },
  { title: "Customers", items: [
    { label: "Customers", href: "pages/customers.html", icon: "users", page: "customers", roles: ["super_admin","staff"] }
  ]},
  { title: "Workshop", icon: "wrench", items: [
    { label: "Job Cards", href: "pages/repairs.html", color: "#F58A4B", page: "repairs", roles: ["super_admin","staff","workshop"] },
    { label: "Vehicle Checklist", href: "pages/checklist.html", color: "#60A5FA", page: "checklist", roles: ["super_admin","staff","workshop"] },
    { label: "Quotations", href: "pages/quotations.html", color: "#A78BFA", page: "quotations", roles: ["super_admin","staff","workshop"] },
    { label: "Receipts", href: "pages/receipts.html", color: "#34D399", page: "receipts", roles: ["super_admin","staff","accounting"] }
  ]},
  { title: "Inventory", icon: "package", items: [
    { label: "POS & Stock", href: "pages/shop.html", color: "#34D399", page: "shop" },
    { label: "Suppliers", href: "pages/suppliers.html", color: "#2DD4BF", page: "suppliers", roles: ["super_admin","staff","workshop","accounting"] },
    { label: "Landed Cost", href: "pages/landed-cost.html", color: "#F472B6", page: "landed-cost", roles: ["super_admin","accounting"] }
  ]},
  { title: "Finance & Admin", icon: "ellipsis", items: [
    { label: "HR & Payroll", href: "pages/technicians.html", color: "#A78BFA", page: "technicians", roles: ["super_admin","accounting"] },
    { label: "Commissions", href: "pages/commissions.html", color: "#FACC15", page: "commissions", roles: ["super_admin","accounting"] },
    { label: "Banking & Cashbook", href: "pages/cashbook.html", color: "#F58A4B", page: "cashbook", roles: ["super_admin","accounting"] },
    { label: "Payables", href: "pages/payables.html", color: "#A78BFA", page: "payables", roles: ["super_admin","accounting"] },
    { label: "Ledger & Customer Accounts", href: "pages/ledger.html", color: "#FB7185", page: "ledger", roles: ["super_admin","accounting"] },
    { label: "Accounting Tools", href: "pages/accounting.html", color: "#FACC15", page: "accounting", roles: ["super_admin","accounting"] },
    { label: "Fixed Assets", href: "pages/fixed-assets.html", color: "#2DD4BF", page: "fixed-assets", roles: ["super_admin","accounting"] },
    { label: "Financial Statements", href: "pages/financial-statements.html", color: "#F472B6", page: "financial-statements", roles: ["super_admin","accounting"] },
    { label: "Analytics", href: "/index.html#analytics-home-content", color: "#60A5FA", page: "analytics", roles: ["super_admin","accounting"] },
    { label: "Centric Intelligence", href: "pages/centric-intelligence.html", color: "#A78BFA", page: "centric-intelligence", roles: ["super_admin","accounting"] },
    { label: "Taxes & Settings", href: "pages/settings.html", color: "#F58A4B", page: "settings" }
  ]}
];

const KEY = "centric-glass-sidebar";
const page = () => location.pathname.endsWith("/index.html") && location.hash === "#analytics-home-content" ? "analytics" : (location.pathname.split("/").pop() || "index.html").replace(/\.html$/i, "");
const inPages = () => /\/pages\//.test(location.pathname);
const hrefFor = href => inPages() ? (href === "index.html" ? "../index.html" : href.replace(/^pages\//, "")) : href;
const role = () => String(document.body.dataset.role || "staff").toLowerCase();
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const initials = value => String(value || "CA").trim().split(/\s+/).slice(0,2).map(x => x[0] || "").join("").toUpperCase();

function icon(name) { return '<i data-lucide="' + name + '" aria-hidden="true"></i>'; }

const GROUPS_KEY = "centric-glass-groups";
const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function savedGroups() {
  try { return JSON.parse(localStorage.getItem(GROUPS_KEY) || "{}") || {}; } catch (_) { return {}; }
}
function saveGroup(title, open) {
  try { localStorage.setItem(GROUPS_KEY, JSON.stringify({ ...savedGroups(), [title]: open })); } catch (_) {}
}

// Plain links go to a page. Folder buttons only open and close their group.
function label(text) { return '<span class="glass-nav-label">' + esc(text) + '</span>'; }
function visibleNav() {
  return NAV.map(group => ({ ...group, items: group.items.filter(item => !item.roles || item.roles.includes(role())) }))
    .filter(group => group.items.length);
}
const NAV_ICONS = {
  index:"layout-dashboard", customers:"users", repairs:"wrench", checklist:"clipboard-check",
  quotations:"file-text", receipts:"receipt", shop:"shopping-cart", suppliers:"truck",
  "landed-cost":"package-check", technicians:"users-round", commissions:"badge-dollar-sign",
  cashbook:"landmark", payables:"wallet", ledger:"book-open", accounting:"calculator",
  "fixed-assets":"building-2", "financial-statements":"chart-no-axes-combined",
  analytics:"chart-pie", "centric-intelligence":"brain-circuit", settings:"settings"
};
function navGroups(current) {
  const links = visibleNav().flatMap(group => group.items);
  return '<section class="glass-nav-group" aria-label="Centric modules">' +
    links.map(item => {
      const itemIcon = item.icon || NAV_ICONS[item.page] || "circle";
      const title = item.label;
      return '<a class="glass-nav-link' + (item.page === current ? ' is-active' : '') + '" href="' + esc(hrefFor(item.href)) + '"' +
        (item.page === current ? ' aria-current="page"' : '') + ' data-tip="' + esc(title) + '" title="' + esc(title) + '" aria-label="' + esc(title) + '">' +
        icon(itemIcon) + label(title) + '</a>';
    }).join("") + '</section>';
}

// Where the current page sits in the navigation, for the header's page context.
function pageContext() {
  const current = page();
  for (const group of visibleNav()) {
    const item = group.items.find(entry => entry.page === current);
    if (item) return { group: group.title === item.label ? "" : group.title, label: item.label };
  }
  const heading = document.querySelector(".main h1, .main h2");
  return heading ? { group: "", label: heading.textContent.trim().slice(0, 60) } : null;
}

function buildSidebar(current) {
  return '<aside class="glass-sidebar" id="glass-sidebar" aria-label="Main navigation">' +
    '<div class="glass-sidebar-brand"><span class="glass-brand-mark" aria-hidden="true">CM</span><span class="glass-brand-name">Car Management System</span>' +
    '<button class="glass-icon-button glass-sidebar-close" type="button" aria-label="Close navigation">' + icon("x") + '</button></div>' +
    '<nav class="glass-sidebar-nav" aria-label="Modules">' + navGroups(current) + '</nav></aside>';
}

function buildHeader() {
  const accountName = document.body.dataset.accountName || "Car Management System";
  const accountRole = (role() || "staff").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  return '<header class="glass-header" id="glass-header">' +
    '<div class="glass-header-start">' +
    '<button class="glass-icon-button glass-menu-toggle" type="button" aria-label="Toggle navigation" aria-controls="glass-sidebar" aria-expanded="true">' + icon("panel-left") + '</button>' +
    '<a class="glass-header-brand" href="' + esc(hrefFor("index.html")) + '" aria-label="Car Management System home"><span class="glass-brand-mark" aria-hidden="true">CM</span><strong>Car Management System</strong></a>' +
    '<div class="glass-page-context" aria-live="polite"></div></div>' +
    '<div class="glass-search hs" id="hs" role="search"><i data-lucide="search" aria-hidden="true"></i><input id="hs-input" type="search" placeholder="Search customers, vehicles, job cards, parts..." autocomplete="off" aria-label="Search the system"><kbd aria-hidden="true">/</kbd>' +
    '<div class="hs-panel" id="hs-panel" hidden><div class="hs-chips" id="hs-chips" role="group" aria-label="Search categories"></div><div id="hs-results" aria-live="polite"></div></div></div>' +
    '<div class="glass-header-actions"><a class="glass-job-action" href="' + esc(hrefFor("pages/repairs.html")) + '?new=1">' + icon("plus") + '<span>Job Card</span></a>' +
    '<a class="glass-icon-button glass-shop-action" href="' + esc(hrefFor("pages/shop.html")) + '" aria-label="Open shop" title="Shop">' + icon("shopping-cart") + '</a>' +
    
    '<div class="glass-notification-slot" id="glass-network-slot"><button class="glass-net" id="glass-net" type="button" data-level="" aria-label="Network strength" title="Checking connection…"><span class="glass-net-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button></div>' +
    '<button class="glass-icon-button glass-notif-button" type="button" data-open-notifications aria-label="Notifications" aria-controls="global-notif-panel" aria-expanded="false" title="Notifications">' +
    icon("bell") + '<span class="glass-count-badge" data-attn-total hidden></span></button>' +
    '<div class="glass-profile-wrap"><button class="glass-profile" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="glass-profile-menu" aria-label="Account menu">' +
    '<span class="glass-avatar" aria-hidden="true">' + esc(initials(accountName)) + '</span>' + icon("chevron-down") + '</button>' +
    '<div class="glass-menu glass-profile-menu" id="glass-profile-menu" role="menu" aria-label="Account" hidden>' +
    '<div class="glass-menu-account" role="none"><strong data-account-name>' + esc(accountName) + '</strong><small data-account-email></small><span class="glass-role">' + esc(accountRole) + '</span></div>' +
    '<a role="menuitem" href="' + esc(hrefFor("pages/settings.html")) + '">' + icon("settings") + 'Settings</a>' +
    
    '<button role="menuitem" type="button" data-glass-signout>' + icon("log-out") + 'Sign out</button></div></div>' +
    '</div></header>';
}


function buildFloatingDock() {
  return '<nav class="centric-floating-dock" aria-label="Quick actions">' +
    '<a class="centric-dock-button" href="' + esc(hrefFor("index.html")) + '" aria-label="Home" title="Home">' + icon("house") + '</a>' +
    '<button class="centric-dock-button" type="button" data-contact-open aria-label="Contact" title="Contact">' + icon("contact") + '</button>' +
    '<button class="centric-dock-button" type="button" data-open-notifications aria-label="Notifications" title="Notifications"><span class="centric-dock-badge" data-attn-total hidden></span>' + icon("bell") + '</button>' +
    '<button class="centric-dock-button theme-toggle" type="button" aria-label="Switch theme" title="Switch theme">' + icon(themeName() === "dark" ? "sun" : "moon") + '</button>' +
    '<button class="centric-dock-button" type="button" data-dock-search aria-label="Search" title="Search">' + icon("search") + '</button>' +
    '</nav>' +
    '<dialog class="centric-contact-dialog" id="centric-contact-dialog" aria-labelledby="centric-contact-title">' +
    '<div class="centric-contact-card"><button type="button" class="centric-contact-close" data-contact-close aria-label="Close contact details">' + icon("x") + '</button>' +
    '<span class="centric-contact-mark" aria-hidden="true">CM</span><p class="centric-contact-kicker">CENTRIC AUTO MOBILE</p>' +
    '<h2 id="centric-contact-title">Contact &amp; about</h2><p>Auto Parts &amp; Repairs</p>' +
    '<a href="tel:+263716905081">' + icon("phone") + '+263 71 690 5081</a>' +
    '<p class="centric-contact-note">Workshop management, vehicle repairs and auto-parts sales.</p></div></dialog>';
}

/* ---- Keep the header and sidebar from reloading between pages ----
   The finished shell is saved for this tab. The next page puts that copy back before the first paint
   (see js/theme.js), then this module just wires it up instead of rebuilding it. */
const CACHE_PREFIX = "apr-shell3:";
const canon = html => String(html)
  .replace(/ is-active/g, "").replace(/ is-open/g, "").replace(/ data-has-active/g, "")
  .replace(/ aria-current="page"/g, "").replace(/ aria-expanded="(true|false)"/g, "")
  .replace(/href="([^"]*)"/g, (m, h) => {
    try { return 'href="' + new URL(h.replace(/&amp;/g, "&"), location.href).href + '"'; } catch (_) { return m; }
  });
const themeName = () => document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
const normPath = p => { p = String(p).replace(/\.html$/i, "").replace(/\/+$/, ""); return p.replace(/\/index$/, "") || "/"; };
const samePath = (a, b) => normPath(a) === normPath(b);

const pageOf = href => { try { return new URL(href, location.href).pathname.split("/").pop().replace(/\.html$/i, "") || "index"; } catch (_) { return ""; } };
const badgeText = n => (n > 9 ? "9+" : String(n));

// Shows how many things need attention on each page next to its sidebar link (and on a collapsed folder).
function applyAttention(root, detail) {
  if (!root) return;
  const counts = (detail && detail.counts) || {};
  root.querySelectorAll(".glass-nav-badge[data-attn-page], .glass-nav-badge[data-attn-folder]").forEach(n => n.remove());
  const make = (n, attr) => {
    const b = document.createElement("span");
    b.className = "glass-nav-badge"; b.setAttribute(attr, "");
    b.textContent = badgeText(n);
    b.title = n + (n === 1 ? " item needs attention" : " items need attention");
    return b;
  };
  root.querySelectorAll("a.glass-nav-link, a.glass-nav-sublink").forEach(a => {
    const n = counts[pageOf(a.getAttribute("href"))] || 0;
    a.toggleAttribute("data-attention", n > 0);
    if (n) a.append(make(n, "data-attn-page"));
  });
  root.querySelectorAll(".glass-nav-folder").forEach(folder => {
    let n = 0;
    folder.querySelectorAll("a.glass-nav-sublink").forEach(a => { n += counts[pageOf(a.getAttribute("href"))] || 0; });
    folder.toggleAttribute("data-attention", n > 0);
    const btn = folder.querySelector(".glass-nav-folder-btn");
    if (btn && n) btn.insertBefore(make(n, "data-attn-folder"), btn.querySelector(".glass-nav-chevron"));
  });
  const total = root.querySelector("[data-attn-total]");
  if (total) {
    const u = (detail && detail.unread) || 0;
    total.hidden = !u; total.textContent = u ? badgeText(u) : "";
    total.closest("button")?.setAttribute("aria-label", u ? "Notifications, " + u + " unread" : "Notifications");
  }
}
window.addEventListener("apr:attention-change", event => applyAttention(document.getElementById("glass-app-chrome"), event.detail));

function markActive(root) {
  root.querySelectorAll("a.glass-nav-link, a.glass-nav-sublink").forEach(a => {
    let on = false;
    try { on = samePath(new URL(a.getAttribute("href"), location.href).pathname, location.pathname); } catch (_) {}
    a.classList.toggle("is-active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  syncGroups(root);
  paintContext(root);
}

function paintContext(root) {
  const slot = root.querySelector(".glass-page-context");
  if (!slot) return;
  const context = pageContext();
  slot.textContent = "";
  if (!context) return;
  if (context.group) { const small = document.createElement("small"); small.textContent = context.group; slot.append(small); }
  const strong = document.createElement("strong"); strong.textContent = context.label; slot.append(strong);
}

// The marker lives on the page you are on. If its folder is closed (or the rail hides it) the folder carries it instead.
function syncGroups(root) {
  const saved = savedGroups();
  root.querySelectorAll(".glass-nav-folder").forEach(folder => {
    const hasActive = !!folder.querySelector("a.is-active");
    folder.toggleAttribute("data-has-active", hasActive);
    const title = folder.getAttribute("data-group");
    const open = hasActive || (saved[title] !== undefined && !!saved[title]);
    folder.classList.toggle("is-open", open);
    folder.querySelector(".glass-nav-folder-btn")?.setAttribute("aria-expanded", String(open));
  });
}

function cacheShell(root, sig) {
  try {
    const clone = root.cloneNode(true);
    clone.querySelectorAll("a[href]").forEach(a => a.setAttribute("href", new URL(a.getAttribute("href"), location.href).href));
    clone.querySelectorAll(".is-active").forEach(a => a.classList.remove("is-active"));
    clone.querySelectorAll("[data-has-active]").forEach(a => a.removeAttribute("data-has-active"));
    clone.querySelectorAll("[aria-current]").forEach(a => a.removeAttribute("aria-current"));
    clone.querySelectorAll("#global-notif-bell, #global-notif-panel, .glass-tooltip").forEach(n => n.remove());
    clone.querySelectorAll(".glass-nav-badge[data-attn-page], .glass-nav-badge[data-attn-folder]").forEach(n => n.remove());
    clone.querySelectorAll("[data-attention]").forEach(n => n.removeAttribute("data-attention"));
    clone.querySelectorAll("[data-attn-total]").forEach(n => { n.hidden = true; n.textContent = ""; });
    clone.querySelectorAll(".glass-page-context").forEach(n => { n.textContent = ""; });
    clone.querySelectorAll("#hs-input").forEach(n => { n.removeAttribute("data-search-bound"); n.removeAttribute("value"); });
    clone.querySelectorAll("#hs-chips, #hs-results").forEach(n => { n.innerHTML = ""; });
    clone.querySelectorAll("#glass-net").forEach(n => { n.removeAttribute("data-bound"); n.dataset.level = ""; });
    clone.querySelectorAll("#glass-profile-menu, #hs-panel").forEach(n => n.setAttribute("hidden", ""));
    clone.querySelectorAll("[aria-expanded]:not(.glass-nav-folder-btn)").forEach(n => n.setAttribute("aria-expanded", "false"));
    clone.removeAttribute("data-cached");
    sessionStorage.setItem(CACHE_PREFIX + themeName(), JSON.stringify({ sig, html: clone.innerHTML }));
  } catch (_) {}
}

function clearShellCache() {
  try {
    Object.keys(sessionStorage).filter(k => k.startsWith("apr-shell")).forEach(k => sessionStorage.removeItem(k));
  } catch (_) {}
}

const focusables = container => [...container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
  .filter(el => el.offsetParent !== null || el.getClientRects().length);

// One tooltip element, shown beside rail icons when the sidebar is collapsed.
function bindRailTooltips(sidebar) {
  let tip = document.querySelector(".glass-tooltip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "glass-tooltip"; tip.id = "glass-rail-tooltip"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
    document.body.append(tip);
  }
  const show = target => {
    if (!document.body.classList.contains("glass-sidebar-collapsed") || !target?.dataset.tip) return;
    tip.textContent = target.dataset.tip;
    tip.hidden = false;
    const r = target.getBoundingClientRect();
    tip.style.left = Math.round(r.right + 10) + "px";
    tip.style.top = Math.round(r.top + r.height / 2 - tip.offsetHeight / 2) + "px";
  };
  const hide = () => { tip.hidden = true; };
  sidebar.addEventListener("pointerover", e => show(e.target.closest("[data-tip]")));
  sidebar.addEventListener("pointerout", e => { if (!e.relatedTarget || !e.relatedTarget.closest?.("[data-tip]")) hide(); });
  sidebar.addEventListener("focusin", e => show(e.target.closest("[data-tip]")));
  sidebar.addEventListener("focusout", hide);
  sidebar.querySelector(".glass-sidebar-nav")?.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
}

// A menu button + role="menu" popup: click, Escape, outside click and arrow keys.
function bindMenu(button, menu) {
  const items = () => focusables(menu).filter(el => el.getAttribute("role") === "menuitem");
  const setOpen = (open, focusFirst) => {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open && focusFirst) items()[0]?.focus();
  };
  button.addEventListener("click", () => setOpen(menu.hidden, false));
  button.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true, true); }
    else if (e.key === "Escape" && !menu.hidden) { e.preventDefault(); setOpen(false); }
  });
  menu.addEventListener("keydown", e => {
    const list = items(); const i = list.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); button.focus(); }
    else if (e.key === "Tab") setOpen(false);
  });
  document.addEventListener("click", e => { if (!menu.hidden && !menu.contains(e.target) && !button.contains(e.target)) setOpen(false); });
  return setOpen;
}

function bindShell(root) {
  const sidebar = root.querySelector("#glass-sidebar");
  const header = root.querySelector("#glass-header");
  const toggle = header.querySelector(".glass-menu-toggle");
  const backdrop = root.querySelector(".glass-sidebar-backdrop");
  const mobile = () => matchMedia("(max-width: 900px)").matches;
  let drawerReturnFocus = null;
  const setCollapsed = collapsed => {
    const wasOpen = document.body.classList.contains("glass-drawer-open");
    document.body.classList.toggle("glass-sidebar-collapsed", collapsed && !mobile());
    document.body.classList.toggle("glass-drawer-open", !collapsed && mobile());
    toggle.setAttribute("aria-expanded", String(!collapsed));
    if (!mobile()) {
      try { localStorage.setItem(KEY, collapsed ? "collapsed" : "expanded"); } catch (_) {}
    } else if (!collapsed && !wasOpen) {
      // Drawer opened: move focus into it, remember where to return.
      drawerReturnFocus = document.activeElement;
      requestAnimationFrame(() => (sidebar.querySelector(".is-active") || focusables(sidebar)[0])?.focus({ preventScroll: true }));
    } else if (collapsed && wasOpen) {
      const target = drawerReturnFocus && drawerReturnFocus.isConnected ? drawerReturnFocus : toggle;
      drawerReturnFocus = null;
      target.focus({ preventScroll: true });
    }
  };
  let saved = "expanded";
  try { saved = localStorage.getItem(KEY) || "expanded"; } catch (_) {}
  if (mobile()) {
    document.body.classList.remove("glass-sidebar-collapsed", "glass-drawer-open");
    toggle.setAttribute("aria-expanded", "false");
  } else {
    setCollapsed(saved === "collapsed");
  }
  toggle.addEventListener("click", () => {
    if (mobile()) setCollapsed(document.body.classList.contains("glass-drawer-open"));
    else setCollapsed(!document.body.classList.contains("glass-sidebar-collapsed"));
  });
  sidebar.querySelector(".glass-sidebar-close").addEventListener("click", () => setCollapsed(true));
  backdrop.addEventListener("click", () => setCollapsed(true));
  sidebar.querySelectorAll("a.glass-nav-link, a.glass-nav-sublink").forEach(a => a.addEventListener("click", () => { if (mobile()) setCollapsed(true); }));
  // The open drawer behaves like a dialog: Escape closes it and Tab stays inside.
  document.addEventListener("keydown", event => {
    if (!mobile() || !document.body.classList.contains("glass-drawer-open")) return;
    if (event.key === "Escape" && !document.body.classList.contains("apr-modal-open")) { event.preventDefault(); setCollapsed(true); }
    else if (event.key === "Tab") {
      const list = focusables(sidebar); if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      else if (!sidebar.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
    }
  });
  // Folder buttons toggle their group. On the narrow rail there is no room for the links, so a folder opens the full sidebar first.
  sidebar.querySelectorAll(".glass-nav-folder-btn").forEach(button => button.addEventListener("click", () => {
    const folder = button.closest(".glass-nav-folder");
    const title = folder.getAttribute("data-group");
    if (document.body.classList.contains("glass-sidebar-collapsed")) {
      saveGroup(title, true);
      syncGroups(root);
      setCollapsed(false);
      return;
    }
    const hasActivePage = folder.hasAttribute("data-has-active");
    const open = hasActivePage || !folder.classList.contains("is-open");
    saveGroup(title, open);
    folder.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
  }));
  syncGroups(root);
  paintContext(root);
  bindRailTooltips(sidebar);
  window.addEventListener("resize", () => {
    if (!mobile()) {
      document.body.classList.remove("glass-drawer-open");
      let preference = "expanded";
      try { preference = localStorage.getItem(KEY) || "expanded"; } catch (_) {}
      document.body.classList.toggle("glass-sidebar-collapsed", preference === "collapsed");
      toggle.setAttribute("aria-expanded", String(preference !== "collapsed"));
    } else {
      document.body.classList.remove("glass-sidebar-collapsed");
      toggle.setAttribute("aria-expanded", String(document.body.classList.contains("glass-drawer-open")));
    }
  });

  const profile = header.querySelector(".glass-profile");
  const profileMenu = header.querySelector("#glass-profile-menu");
  const setProfileOpen = bindMenu(profile, profileMenu);
  header.querySelector("[data-glass-signout]").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    clearShellCache();
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      location.replace(inPages() ? "../login.html" : "login.html");
    } catch (error) {
      console.error("Sign out failed:", error);
      alert("Could not sign out. Please try again.");
      button.disabled = false;
    }
  });

  const switchTheme = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("apr-theme", next); } catch (_) {}
    window.dispatchEvent(new CustomEvent("apr:theme-changed", { detail: { mode: next } }));
  };
  root.querySelector(".centric-floating-dock .theme-toggle").addEventListener("click", switchTheme);
  

  root.querySelector("[data-dock-search]")?.addEventListener("click", () => { const input = header.querySelector("#hs-input"); input?.focus(); input?.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
  const contactDialog = root.querySelector("#centric-contact-dialog");
  root.querySelector("[data-contact-open]")?.addEventListener("click", () => contactDialog?.showModal());
  root.querySelector("[data-contact-close]")?.addEventListener("click", () => contactDialog?.close());
  contactDialog?.addEventListener("click", event => { if (event.target === contactDialog) contactDialog.close(); });

  // The notification module owns the data; the floating dock button opens its panel.
  root.querySelectorAll("[data-open-notifications]").forEach(button => button.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    setProfileOpen(false);
    document.dispatchEvent(new CustomEvent("apr:open-notifications", { detail: { anchor: event.currentTarget, toggle: true } }));
  }));
  initNetworkStatus();
  try { applyAttention(root, JSON.parse(sessionStorage.getItem("apr-attention") || "null")); } catch (_) {}

  // dashboard-search.js is loaded by each dashboard page and binds to #hs-input.
  if (window.lucide) window.lucide.createIcons();
}

function paintAccount(root, name, email, image) {
  root.querySelectorAll("[data-account-name]").forEach(n => { n.textContent = name; });
  root.querySelectorAll("[data-account-email]").forEach(n => { n.textContent = email || ""; });
  const avatar = root.querySelector(".glass-avatar");
  const button = root.querySelector(".glass-profile");
  if (button) button.setAttribute("aria-label", "Account menu for " + name);
  if (!avatar) return;
  if (image) {
    const photo = document.createElement("img");
    photo.src = image; photo.alt = ""; photo.referrerPolicy = "no-referrer";
    avatar.textContent = ""; avatar.append(photo);
  } else if (!avatar.querySelector("img")) avatar.textContent = initials(name);
}

export function initializeGlassAppShell() {
  if (!document.body?.classList.contains("dashboard-page")) return;
  const existing = document.getElementById("glass-app-chrome");
  if (existing && !existing.dataset.cached && document.getElementById("glass-sidebar") && document.getElementById("glass-header")) return;
  document.body.classList.add("glass-app-shell");
  if (!document.querySelector("link[data-centric-floating-shell]")) {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = new URL("../css/centric-floating-shell.css?v=20261231", import.meta.url).href;
    style.dataset.centricFloatingShell = "true";
    document.head.append(style);
  }
  const current = page();
  const sig = canon(buildHeader() + navGroups(current));
  let root = existing;
  if (root && root.dataset.cached && root.dataset.sig === sig && root.querySelector("#glass-sidebar") && root.querySelector("#glass-header")) {
    // The shell was already painted from the saved copy: keep those elements, just wire them up.
    root.removeAttribute("data-cached");
    markActive(root);
  } else {
    root = document.createElement("div");
    root.id = "glass-app-chrome";
    root.innerHTML = buildHeader() + buildSidebar(current) + buildFloatingDock() +
      '<button class="glass-sidebar-backdrop" type="button" aria-label="Close navigation" tabindex="-1"></button>';
    if (existing) existing.replaceWith(root); else document.body.prepend(root);
  }
  root.dataset.sig = sig;
  bindShell(root);
  if (window.lucide) window.lucide.createIcons();
  cacheShell(root, sig);
  window.dispatchEvent(new Event("apr:shell-ready"));
  // Resolve the signed-in account label from Supabase without blocking shell rendering.
  supabase.auth.getUser().then(({ data }) => {
    const user = data?.user;
    if (!user) return;
    const name = document.body.dataset.accountName || user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Car Management System";
    paintAccount(root, name, document.body.dataset.accountEmail || user.email, user.user_metadata?.avatar_url || user.user_metadata?.picture);
    cacheShell(root, sig);
  }).catch(error => console.warn("Profile details unavailable:", error));
}
