import { defineConfig } from '@playwright/test';

const PORT = 4173;
const URL = `http://localhost:${PORT}/calcu-sketch/`;

/** End-to-end tests run against the production build, so the offline copy is tested too. */
export default defineConfig({
  testDir: 'tests/e2e',
  // the CI machine is several times slower than a desk machine, WebKit most of all
  timeout: process.env.CI ? 180_000 : 90_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: URL,
    // the target iPad: 1180 × 820 points at 2×
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 2,
    hasTouch: true,
    serviceWorkers: 'allow',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run preview',
    url: URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
