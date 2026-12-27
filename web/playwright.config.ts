import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const gatewayURL =
  process.env.PLAYWRIGHT_GATEWAY_URL ?? "http://localhost:5200";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] },
      // Public Next-only pages on a phone viewport. Gateway specs stay desktop.
      testMatch:
        /(^|\/)(smoke|public-pages|status-pages|login-library|catalog-detail|catalog-search-url|catalog-filters)\.spec\.ts$/,
    },
  ],
  webServer: process.env.PLAYWRIGHT_NO_WEB_SERVER
    ? undefined
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
  metadata: {
    gatewayURL,
    note:
      "Full stack E2E (gateway + services) requires ./scripts/start-all.sh; CI runs Next-only smoke by default.",
  },
});
