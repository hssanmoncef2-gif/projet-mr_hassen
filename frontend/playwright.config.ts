import { defineConfig, devices } from "@playwright/test";

/**
 * Browser e2e (spec §4/§25 Phase 6). Runs against the local production
 * servers: frontend :3000 (`pnpm start`), backend :4000, PG :5433.
 * Synthetic clinic data only.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "fr-FR",
    timezoneId: "Africa/Tunis",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
      grepInvert: /@mobile/,
    },
    {
      name: "mobile",
      use: { ...devices["Mobile Chrome"], viewport: { width: 375, height: 812 } },
      grep: /@mobile/,
    },
  ],
});