// UI regression tests for the shared shell, modals, responsive layout and theme.
// They run against a local static server with a stubbed, signed-in Supabase
// client, so they need no live data or credentials.
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.UI_TEST_PORT || 4173);

export default defineConfig({
  testDir: "./tests/e2e/ui",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-ui" }]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "node tests/e2e/ui/support/static-server.mjs",
    url: `http://localhost:${port}/login.html`,
    reuseExistingServer: !process.env.CI,
  },
});
