// Test-only: stands in for the Lucide CDN script so icons render as placeholders offline.
window.lucide = { createIcons() { document.querySelectorAll("i[data-lucide]:empty").forEach(i => { i.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>'; }); } };
