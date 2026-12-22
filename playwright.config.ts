import { defineConfig, devices } from '@playwright/test';

const small = { width: 375, height: 667 }; // the smallest iPhone that runs iOS 17
const phone = { isMobile: true, hasTouch: true };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Generous, so a busy computer does not count as a fault. What a test waits for must still come true.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // Recording every step is slow, so on this PC it is off: add `--trace on` to look into a failure.
  // The time zone says how short the days are, and GitHub's computers have none.
  use: { baseURL: 'http://localhost:5191', timezoneId: 'Europe/Rome', trace: process.env.CI ? 'retain-on-failure' : 'off' },
  // The app runs in WebKit on the iPhone. That engine is only installed on GitHub,
  // so the tests run in Chromium on this PC and in both there.
  projects: [
    { name: 'light', use: { ...devices['Desktop Chrome'], ...phone, viewport: { width: 390, height: 844 }, colorScheme: 'light' } },
    { name: 'dark-small', use: { ...devices['Desktop Chrome'], ...phone, viewport: small, colorScheme: 'dark' } },
    ...(process.env.CI ? [{ name: 'webkit', use: { ...devices['iPhone 15'] } }] : []),
  ],
  // The finished build, because that is what goes on the iPhone.
  webServer: { command: 'npx vite build && npx vite preview --port 5191 --strictPort', url: 'http://localhost:5191', timeout: 240_000 },
});
