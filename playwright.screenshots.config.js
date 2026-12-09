import { defineConfig } from "@playwright/test"

const PORT = 5175

export default defineConfig({
  testDir: "./screenshots",
  snapshotPathTemplate: "docs/{arg}@2x{ext}",
  timeout: 180000,
  expect: { timeout: 60000, toHaveScreenshot: { scale: "device" } },
  fullyParallel: true,
  workers: 4,
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    // Each view stands at once, so one frame after a click draws it whole.
    reducedMotion: "reduce"
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true
  }
})
