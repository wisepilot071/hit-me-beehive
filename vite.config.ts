import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative paths let the same build run at a domain root (Vercel) and in a sub-folder (GitHub Pages).
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 900 },
  test: { include: ["tests/rules/**/*.test.ts", "tests/balance/**/*.test.ts"], testTimeout: 60_000 },
});
