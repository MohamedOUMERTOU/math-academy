import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the running stack (docker compose: app on :3000, Keycloak on :8080, demo data).
 *   npm run e2e                       → bundled Chromium (run `npx playwright install chromium` once)
 *   PW_CHANNEL=chrome npm run e2e     → the Chrome installed on this machine
 *   E2E_BASE_URL=http://localhost:5173 npm run e2e  → against `npm run dev`
 */
const channel = process.env.PW_CHANNEL || undefined;

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/, use: { ...devices['Desktop Chrome'], channel } },
    { name: 'public', testMatch: /public\.spec\.ts/, use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', testMatch: /mobile\.spec\.ts/, use: { ...devices['Pixel 7'], channel } },
    { name: 'i18n', testMatch: /i18n\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], channel } },
    { name: 'practice', testMatch: /practice\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], channel } },
    {
      name: 'student',
      testMatch: /student\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], channel, storageState: 'e2e/.auth/student.json' },
    },
    {
      name: 'teacher',
      testMatch: /teacher\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], channel, storageState: 'e2e/.auth/teacher.json' },
    },
    {
      name: 'admin',
      testMatch: /admin\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], channel, storageState: 'e2e/.auth/admin.json' },
    },
  ],
});
