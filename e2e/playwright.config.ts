import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  // Removes events published by the suite; see global-teardown.ts.
  globalTeardown: "./global-teardown.ts",
  fullyParallel: false,
  // Specs share the seeded events and clear `registrations` in afterEach, so
  // serialize workers to prevent cross-file database contention.
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});

