import { defineConfig } from "@playwright/test";

// Runs against the dev server (the only build that accepts a test wallet). Uses the machine's Chrome.
// E2E_BASE_URL points the read-only checks at a deployed site instead (no web server is started then):
//   E2E_BASE_URL=https://standing-billing.vercel.app pnpm exec playwright test -g "axe"
const remote = process.env.E2E_BASE_URL;
const chrome = process.env.CHROME_PATH ?? `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`;

export default defineConfig({
  testDir: "e2e",
  timeout: 240_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: remote ?? "http://localhost:5173", launchOptions: { executablePath: chrome }, trace: "retain-on-failure" },
  ...(remote ? {} : { webServer: { command: "pnpm dev --port 5173 --strictPort", url: "http://localhost:5173/app/limits", reuseExistingServer: true } }),
});
