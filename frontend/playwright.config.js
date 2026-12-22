// // @ts-check
// import { defineConfig, devices } from '@playwright/test';

// /**
//  * Read environment variables from file.
//  * https://github.com/motdotla/dotenv
//  */
// // import dotenv from 'dotenv';
// // import path from 'path';
// // dotenv.config({ path: path.resolve(__dirname, '.env') });

// /**
//  * @see https://playwright.dev/docs/test-configuration
//  */
// export default defineConfig({
//   testDir: './e2e',
//   /* Run tests in files in parallel */
//   fullyParallel: true,
//   /* Fail the build on CI if you accidentally left test.only in the source code. */
//   forbidOnly: !!process.env.CI,
//   /* Retry on CI only */
//   retries: process.env.CI ? 2 : 0,
//   /* Opt out of parallel tests on CI. */
//   workers: process.env.CI ? 1 : undefined,
//   /* Reporter to use. See https://playwright.dev/docs/test-reporters */
//   reporter: 'html',
//   /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
//   use: {
//     /* Base URL to use in actions like `await page.goto('')`. */
//     // baseURL: 'http://localhost:3000',

//     /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
//     trace: 'on-first-retry',
//   },

//   /* Configure projects for major browsers */
//   projects: [
//     {
//       name: 'chromium',
//       use: { ...devices['Desktop Chrome'] },
//     },

//     {
//       name: 'firefox',
//       use: { ...devices['Desktop Firefox'] },
//     },

//     {
//       name: 'webkit',
//       use: { ...devices['Desktop Safari'] },
//     },

//     /* Test against branded browsers. */
//     // {
//     //   name: 'Microsoft Edge',
//     //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
//     // },
//     // {
//     //   name: 'Google Chrome',
//     //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
//     // },
//   ],

//   /* Run your local dev server before starting the tests */
//   // webServer: {
//   //   command: 'npm run start',
//   //   url: 'http://localhost:3000',
//   //   reuseExistingServer: !process.env.CI,
//   // },
// });

import { defineConfig, devices } from '@playwright/test'

const e2ePort = process.env.E2E_PORT || '5187'

export default defineConfig({
  testDir: './e2e',
  // Smoke dùng backend thật chỉ chạy thủ công; CI chạy bộ UI mock độc lập.
  testIgnore: process.env.CI ? ['**/live-backend.smoke.spec.js'] : [],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 2 : 0,
  failOnFlakyTests: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [['html', { outputFolder: 'playwright-report', open: 'never' }], ['list']]
    : [['html', { outputFolder: 'playwright-report', open: 'never' }]],

  use: {
    baseURL: process.env.BASE_URL || `http://127.0.0.1:${e2ePort}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Video dùng ffmpeg đi kèm Playwright; bật sau khi cài ffmpeg bằng PW_VIDEO=1.
    video: process.env.PW_VIDEO === '1' ? 'retain-on-failure' : 'off',
  },

  projects: [
    {
      name: 'desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        // GitHub Actions cài Chromium; local Windows tiếp tục dùng Chrome đã cài.
        ...(process.env.CI ? {} : { channel: 'chrome' }),
        viewport: { width: 1440, height: 900 },
      },
    },
  ],

  webServer: process.env.BASE_URL
    ? undefined
    : {
        // 5173 đã bị process khác giữ trên một số máy Windows; khóa cổng riêng cho test.
        command: `npm run dev -- --host 127.0.0.1 --port ${e2ePort} --strictPort`,
        url: `http://127.0.0.1:${e2ePort}`,
        // Không dùng lại server ngoài test: port 5175 có thể đang trỏ tới server cũ/ứng dụng khác.
        reuseExistingServer: false,
        timeout: 120_000,
      },
})
