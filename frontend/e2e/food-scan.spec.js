import { test, expect } from '@playwright/test'

// 1x1 valid PNG bytes
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
)

async function taoPhien(page) {
  await page.addInitScript(() => {
    localStorage.setItem('nutrilens_access_token', 'e2e-access-token')
    localStorage.setItem('nutrilens_refresh_token', 'e2e-refresh-token')
    localStorage.setItem('nutrilens_user', JSON.stringify({
      id: 'e2e-user-001',
      fullName: 'Người dùng E2E',
      email: 'e2e.user@example.com',
      role: 'user',
    }))
  })
}

async function mockFoodScanBase(page) {
  await taoPhien(page)
  await page.route('**/api/notifications**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], unreadCount: 0 }) })
  })
  await page.route('**/api/food/search**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ foods: [] }) })
  })
  await page.route('**/api/food/meal-logs**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ logs: [] }) })
  })
  await page.route('**/api/profile**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: { healthMetrics: { tdee: 2000 } } }) })
  })
}

test('E2E-SCAN-001 | Dương | upload ảnh món ăn và hiển thị kết quả nhận diện AI', async ({ page }) => {
  await mockFoodScanBase(page)
  await page.route('**/api/food/scan', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        recognized: true,
        predictions: [
          { slug: 'pho-bo', name: 'Phở bò', confidence: 95.5, available: true },
        ],
        nutrition: {
          foodName: 'Phở bò',
          servingSize: 350,
          calories: 420,
          protein: 24,
          carbs: 52,
          fat: 12,
        },
      }),
    })
  })

  await page.goto('/food-scan')
  await expect(page.getByRole('heading', { name: /Nhận Diện & Phân Tích Món Ăn/i })).toBeVisible()

  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'pho.png',
    mimeType: 'image/png',
    buffer: TINY_PNG,
  })

  await page.getByRole('button', { name: /Nhận diện món ăn/i }).click()
  await expect(page.getByText('Phở bò').first()).toBeVisible()
  await expect(page.getByText(/Đã xác nhận AI/i)).toBeVisible()
})

test('E2E-SCAN-002 | Âm | AI service lỗi hiển thị thông báo lỗi trên giao diện', async ({ page }) => {
  await mockFoodScanBase(page)
  await page.route('**/api/food/scan', async (route) => {
    await route.fulfill({
      status: 502,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'AI Service đang quá tải, vui lòng thử lại sau.' }),
    })
  })

  await page.goto('/food-scan')
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'pho.png',
    mimeType: 'image/png',
    buffer: TINY_PNG,
  })

  await page.getByRole('button', { name: /Nhận diện món ăn/i }).click()
  await expect(page.getByText('AI Service đang quá tải, vui lòng thử lại sau.')).toBeVisible()
})
