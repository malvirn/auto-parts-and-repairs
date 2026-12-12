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
  const button = typeof trigger === "string" ? document.getElementById(trigger) : trigger;
  const rules = fields.map(rule => ({ ...rule, el: document.getElementById(rule.id) })).filter(rule => rule.el);
  rules.forEach(({ el }) => {
    el.setAttribute("aria-required", "true");
    const label = labelFor(el);
    if (label && !label.querySelector(".req")) {
      const mark = document.createElement("span");
      mark.className = "req";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "*";
      // Keep the label text and its asterisk on one line.
      const text = [...label.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
      const line = document.createElement("span");
      line.className = "label-line";
      if (text) { text.replaceWith(line); line.append(text, mark); } else { label.prepend(line); line.append(mark); }
    }
    const clear = () => { if (filled(el)) clearFieldError(el); };
    el.addEventListener("input", clear);
    el.addEventListener("change", clear);
  });
  button?.addEventListener("click", () => {
    if (!when()) return;
    let first = null;
    rules.forEach(({ el, message }) => {
      if (el.closest("[hidden], .hidden") || filled(el)) { clearFieldError(el); return; }
      el.setAttribute("aria-invalid", "true");
      errorNode(el).textContent = message;
      first = first || el;
    });
    first?.focus();
  }, true);
}
