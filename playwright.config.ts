import { defineConfig } from "@playwright/test";

const channel = process.env["PLAYWRIGHT_CHANNEL"];

/** Browser tests run against the real build. Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome. */
export default defineConfig({
  testDir: "tests/browser",
  timeout: 240_000,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4173/",
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ["--ignore-gpu-blocklist", "--enable-gpu", "--autoplay-policy=no-user-gesture-required"] },
    ...(channel ? { channel } : {}),
  },
  webServer: { command: "npm run preview", url: "http://localhost:4173/", reuseExistingServer: true },
});
