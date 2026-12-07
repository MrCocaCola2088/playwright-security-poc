import { defineConfig, devices } from '@playwright/test';

/**
 * Security smoke checks for a LOCAL OWASP Juice Shop.
 * BASE_URL defaults to http://localhost:3000 (docker compose up -d).
 * Never point this suite at systems you do not own or are not authorised to test.
 */
const baseURL = process.env.BASE_URL || 'http://localhost:3000';

if (!/^https?:\/\/(localhost|127\.0\.0\.1|juice-shop)(:\d+)?/.test(baseURL) && !process.env.I_AM_AUTHORISED) {
  throw new Error(
    `Refusing to run security checks against ${baseURL}. ` +
      'Only test systems you own or are authorised to test (set I_AM_AUTHORISED=1 to override).',
  );
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
