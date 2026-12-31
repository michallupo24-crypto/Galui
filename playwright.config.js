import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const local = '/opt/pw-browsers/chromium'; // preinstalled in some environments
const launchOptions = existsSync(local) ? { executablePath: local } : {};
const PORT = 3199;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, launchOptions, trace: 'retain-on-failure', locale: 'he-IL' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions } },
  ],
  // A fresh in-memory database with the demo data for every run.
  webServer: { command: 'node server/index.js', port: PORT, env: { PORT: String(PORT), GALUI_DEMO: '1', DATABASE_URL: ':memory:', SIGNUPS_PER_DAY: '100', ADMIN_KEY: 'only-for-tests-0123456789' } },
});
