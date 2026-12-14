import { defineConfig } from "@playwright/test";

/**
 * Browser end-to-end tests for the SRS §20.3 scenarios.
 * Needs the backend on :4000 and the frontend on :3000 (started automatically
 * when not already running). Uses the locally installed Microsoft Edge, so no
 * browser download is required; set PW_CHANNEL=chrome to use Chrome instead.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: process.env.PW_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
  },
  // With E2E_BASE_URL set, the servers are already running elsewhere.
  webServer: process.env.E2E_BASE_URL ? undefined : [
    { command: "npm --prefix ../backend run start:dev", url: "http://localhost:4000/health", reuseExistingServer: true, timeout: 120_000 },
    { command: "npm run dev", url: "http://localhost:3000/login", reuseExistingServer: true, timeout: 120_000 },
  ],
});
