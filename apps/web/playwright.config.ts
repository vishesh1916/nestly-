import { defineConfig, devices } from "@playwright/test";

/**
 * E2E runs against the local stack (Postgres + seed + API + web).
 * See README "End-to-end tests" before running.
 */
export default defineConfig({
  testDir: "./e2e",
  // Generous: `next dev` compiles a route on first visit and the onboarding
  // spec walks four steps plus the whole fit test.
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  // The specs create accounts and swipe real rows; running them one at a time
  // keeps each deck deterministic.
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
