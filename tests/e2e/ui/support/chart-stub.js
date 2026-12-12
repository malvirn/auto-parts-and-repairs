// Test-only: stands in for the Chart.js CDN script. Records each chart's config so tests can check it.
window.Chart = class {
  constructor(canvas, config) { this.canvas = canvas; this.config = config; (window.__charts = window.__charts || []).push(config); canvas.dataset.chart = config.type; }
  destroy() {}
};
