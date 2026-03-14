import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3100';
const databaseEnv = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
const webServerEnv: Record<string, string> = {
  NODE_ENV: 'test',
};
if (databaseEnv) {
  webServerEnv.DATABASE_URL = databaseEnv;
}

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    headless: true,
  },
  globalSetup: './tests/e2e/global-setup.ts',
  webServer: {
    command: 'npm run start:test',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: webServerEnv,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
