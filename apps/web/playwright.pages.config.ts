import { defineConfig } from '@playwright/test';

/** Tests the plain files that GitHub Pages serves. Run `BASE_PATH=/canspend npm run build:pages` first. */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'pages.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3200', viewport: { width: 360, height: 740 } },
  webServer: {
    command: 'node ../../scripts/serve-pages.ts',
    env: { BASE_PATH: process.env.BASE_PATH ?? '/canspend', PORT: '3200' },
    url: `http://127.0.0.1:3200${process.env.BASE_PATH ?? '/canspend'}/en/`,
    reuseExistingServer: false,
  },
});
