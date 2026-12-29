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
