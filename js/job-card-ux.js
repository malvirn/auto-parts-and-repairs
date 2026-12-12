/* Job card builder: presentation and safety helpers only.
   - Step bar: shows which section is on screen and which required sections are filled.
   - Required fields: a short message appears beside an empty required field when Save
     is pressed. The page's own save handler still runs and still decides what is valid.
   - Unsaved changes: leaving the builder (Back button, closing the tab) asks first.
   No data is read from or written to Supabase here. */

const view = document.getElementById("v-build");
const form = view?.querySelector(".rc-form");
const steps = document.getElementById("job-steps");

if (view && form && steps) {
  const sections = {
    customer: document.getElementById("job-step-customer"),
    vehicle: document.getElementById("job-step-vehicle"),
    work: document.getElementById("job-step-work"),
    parts: document.getElementById("job-step-parts"),
    inspection: view.querySelector(".build-inspection"),
  };
  const links = Object.fromEntries([...steps.querySelectorAll("[data-step-link]")].map(a => [a.dataset.stepLink, a]));
  const REQUIRED = [
    { id: "f-cust", section: "customer", message: "Choose an existing customer or register a new one." },
    { id: "f-name", section: "customer", message: "Enter the customer name." },
    { id: "f-fault", section: "work", message: "Describe the fault the customer reported." },
  ];
  const field = id => document.getElementById(id);
  const filled = id => Boolean(field(id)?.value.trim());

  // ---- Step bar ----
  function paintSteps() {
    const inspectionShown = sections.inspection && !sections.inspection.hidden;
    // Only touch the attribute when it changes: the observer below watches "hidden".
    if (links.inspection && links.inspection.hidden !== !inspectionShown) links.inspection.hidden = !inspectionShown;
    const complete = {
      customer: filled("f-cust") && filled("f-name"),
      vehicle: filled("f-veh") || filled("f-plate") || filled("f-make"),
      work: filled("f-fault"),
      parts: Boolean(field("build-parts-list")?.querySelector(".rc-row")),
      inspection: false,
    };
    Object.entries(links).forEach(([key, link]) => link.toggleAttribute("data-complete", Boolean(complete[key])));
  }
  let currentKey = "customer";
  function setCurrent(key) {
    currentKey = key;
    Object.entries(links).forEach(([k, link]) => {
      if (k === key) link.setAttribute("aria-current", "step"); else link.removeAttribute("aria-current");
    });
  }
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!visible) return;
    const key = Object.keys(sections).find(k => sections[k] === visible.target);
    if (key) setCurrent(key);
  }, { rootMargin: "-120px 0px -55% 0px" });
  Object.values(sections).forEach(section => section && observer.observe(section));
  steps.addEventListener("click", event => {
    const link = event.target.closest("[data-step-link]");
    if (!link) return;
    event.preventDefault();
    const target = sections[link.dataset.stepLink];
    if (!target) return;
    target.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    setCurrent(link.dataset.stepLink);
    (target.querySelector("input:not([type=hidden]):not([hidden]), select, textarea") || target).focus({ preventScroll: true });
  });

  // ---- Required field messages beside the field ----
  function messageFor(input) {
    let node = document.getElementById(input.id + "-error");
    if (!node) {
      node = document.createElement("p");
      node.id = input.id + "-error";
      node.className = "field-error";
      node.setAttribute("role", "alert");
      (input.closest("label") || input).insertAdjacentElement("afterend", node);
      const described = (input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
      if (!described.includes(node.id)) input.setAttribute("aria-describedby", [...described, node.id].join(" "));
    }
    return node;
  }
  function clearError(input) {
    input.removeAttribute("aria-invalid");
    const node = document.getElementById(input.id + "-error");
    if (node) node.textContent = "";
  }
  document.getElementById("save")?.addEventListener("click", () => {
    let first = null;
    REQUIRED.forEach(rule => {
      const input = field(rule.id);
      if (!input) return;
      if (filled(rule.id)) { clearError(input); return; }
      input.setAttribute("aria-invalid", "true");
      messageFor(input).textContent = rule.message;
      first = first || input;
    });
    if (first) first.focus({ preventScroll: false });
  }, true);
  form.addEventListener("input", event => {
    if (event.target.matches("[aria-invalid='true']") && event.target.value.trim()) clearError(event.target);
    paintSteps();
  });
  form.addEventListener("change", paintSteps);
  new MutationObserver(paintSteps).observe(view, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });

  // ---- Unsaved changes ----
  const snapshot = () => [...view.querySelectorAll("input, select, textarea")]
    .filter(el => el.id && el.type !== "file")
    .map(el => el.id + "=" + (el.type === "checkbox" ? el.checked : el.value)).join("&") + "|" + (field("build-parts-list")?.children.length || 0);
  let baseline = null;
  const isOpen = () => !view.hidden;
  const isDirty = () => isOpen() && baseline !== null && snapshot() !== baseline;
  const takeBaseline = () => { baseline = snapshot(); paintSteps(); setCurrent("customer"); };
  new MutationObserver(() => {
    if (isOpen() && baseline === null) setTimeout(takeBaseline, 400); // after the page fills defaults
    if (!isOpen()) baseline = null;
  }).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  if (isOpen()) setTimeout(takeBaseline, 400);

  const back = document.getElementById("b-back");
  back?.addEventListener("click", async event => {
    if (!isDirty() || back.dataset.confirmed === "true") { delete back.dataset.confirmed; return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    const ask = window.aprConfirm || (message => Promise.resolve(window.confirm(message)));
    const leave = await ask("The details you entered on this job card have not been saved and will be lost.", { title: "Leave without saving?", confirmLabel: "Discard changes", danger: true });
    if (leave) { back.dataset.confirmed = "true"; baseline = null; back.click(); }
  }, true);
  window.addEventListener("beforeunload", event => {
    if (!isDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  });
  // Saving successfully returns to the list; the hidden observer clears the baseline then.
  window.__jobBuilderDirty = isDirty;
}

// Job board cards open on click; make them reachable and operable from the keyboard too.
const list = document.getElementById("list");
if (list) {
  const enhance = () => list.querySelectorAll(".rc-row[data-i]:not([tabindex])").forEach(row => {
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    const title = row.querySelector("b")?.textContent?.trim();
    if (title) row.setAttribute("aria-label", "Open job card " + title);
  });
  list.addEventListener("keydown", event => {
    const row = event.target.closest?.(".rc-row[data-i]");
    if (!row || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    row.click();
  });
  new MutationObserver(enhance).observe(list, { childList: true, subtree: true });
  enhance();
}
