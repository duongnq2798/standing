import { defineConfig } from "@playwright/test";

// Runs against the dev server (the only build that accepts a test wallet). Uses the machine's Chrome.
const chrome = process.env.CHROME_PATH ?? `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`;

export default defineConfig({
  testDir: "e2e",
  timeout: 240_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5173", launchOptions: { executablePath: chrome }, trace: "retain-on-failure" },
  webServer: { command: "pnpm dev --port 5173 --strictPort", url: "http://localhost:5173/app/limits", reuseExistingServer: true },
});
