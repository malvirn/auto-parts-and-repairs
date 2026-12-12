/* Shared form presentation helpers (no data access, no validation rules of their own).

   requiredHints({ trigger, fields })
     Marks the listed fields as required (asterisk on their label, aria-required) and,
     when the trigger is pressed, shows a short message beside each one that is empty.
     The page's own handler still runs afterwards and still decides whether to save. */

const filled = el => {
  if (!el) return true;
  if (el.type === "checkbox") return el.checked;
  return Boolean(String(el.value ?? "").trim());
};

function labelFor(input) {
  return input.closest("label") || (input.id && document.querySelector(`label[for="${CSS.escape(input.id)}"]`));
}

function errorNode(input) {
  const id = input.id + "-error";
  let node = document.getElementById(id);
  if (!node) {
    node = document.createElement("p");
    node.id = id;
    node.className = "field-error";
    node.setAttribute("role", "alert");
    // Inside a wrapping label the message stays in the same grid cell as its field.
    const label = labelFor(input);
    if (label && label.contains(input)) label.append(node);
    else (label || input).insertAdjacentElement("afterend", node);
    const described = (input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    if (!described.includes(id)) input.setAttribute("aria-describedby", [...described, id].join(" "));
  }
  return node;
}

export function clearFieldError(input) {
  if (!input) return;
  input.removeAttribute("aria-invalid");
  const node = document.getElementById(input.id + "-error");
  if (node) node.textContent = "";
}

export function requiredHints({ trigger, fields, when = () => true }) {
  // Fields are looked up by id each time: some pages re-render their forms after load.
  const current = () => fields.map(rule => ({ ...rule, el: document.getElementById(rule.id) })).filter(rule => rule.el);
  const mark = () => current().forEach(({ el }) => {
    if (el.dataset.requiredHint === "1") return;
    el.dataset.requiredHint = "1";
    el.setAttribute("aria-required", "true");
    const label = labelFor(el);
    if (label && !label.querySelector(".req")) {
      const star = document.createElement("span");
      star.className = "req";
      star.setAttribute("aria-hidden", "true");
      star.textContent = "*";
      // Keep the label text and its asterisk on one line.
      const text = [...label.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
        || [...label.children].find(child => child.matches("span:not(.req):not(.label-line)") && !child.querySelector("input, select, textarea"));
      const line = document.createElement("span");
      line.className = "label-line";
      if (text) { text.replaceWith(line); line.append(text, star); } else { label.prepend(line); line.append(star); }
    }
  });
  mark();
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; mark(); });
  }).observe(document.body, { childList: true, subtree: true });
  const ids = new Set(fields.map(rule => rule.id));
  const clear = event => { const el = event.target; if (ids.has(el?.id) && filled(el)) clearFieldError(el); };
  document.addEventListener("input", clear, true);
  document.addEventListener("change", clear, true);
  document.addEventListener("click", event => {
    const button = typeof trigger === "string" ? document.getElementById(trigger) : trigger;
    if (!button || !(event.target === button || button.contains(event.target)) || !when()) return;
    let first = null;
    current().forEach(({ el, message }) => {
      if (el.closest("[hidden], .hidden") || filled(el)) { clearFieldError(el); return; }
      el.setAttribute("aria-invalid", "true");
      errorNode(el).textContent = message;
      first = first || el;
    });
    first?.focus();
  }, true);
}
