import { test, expect } from '@playwright/test'

async function taoPhien(page) {
  await page.route('**/api/notifications**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], unreadCount: 0 }),
    })
  })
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

test('E2E-MEAL-001 | Dương | trang nhật ký bữa ăn mở được', async ({ page }) => {
  await taoPhien(page)

  await page.route('**/api/food/meal-logs**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ logs: [], totals: {} }),
    })
  })
  await page.route('**/api/profile', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: null }) })
  })

  await page.goto('/meal-diary')

  await expect(page.getByRole('heading', { name: 'Nhật ký bữa ăn hằng ngày' })).toBeVisible()
})

test('E2E-MEAL-002 | Âm | API lỗi hiển thị thông báo nhật ký', async ({ page }) => {
  await taoPhien(page)

  await page.route('**/api/food/meal-logs**', async (route) => {
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Lỗi thử nghiệm' }),
    })
  })
  await page.route('**/api/profile', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: null }) })
  })

  await page.goto('/meal-diary')

  await expect(page.getByRole('alert')).toContainText('Không thể tải nhật ký bữa ăn')
})

test('E2E-EXERCISE-001 | Dương | trang bài tập mở được', async ({ page }) => {
  await taoPhien(page)

  await page.route('**/api/exercises**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ exercises: [] }),
    })
  })
  await page.route('**/api/exercises/logs**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ logs: [], summary: {} }) })
  })
  await page.route('**/api/profile', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: { currentWeightKg: 65 } }) })
  })

  await page.goto('/exercise')

  await expect(page.getByRole('heading', { name: 'Luyện Tập & Vận Động' })).toBeVisible()
})

test('E2E-EXERCISE-002 | Âm | API danh mục bài tập lỗi', async ({ page }) => {
  await taoPhien(page)

  // Cô lập hai request song song để toast lỗi danh mục không bị toast lịch sử ghi đè.
  await page.route('**/exercises/logs**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ logs: [], summary: {} }) })
  })
  await page.route('**/profile', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: { currentWeightKg: 65 } }) })
  })

  await page.route('**/exercises', async (route) => {
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Không tải được danh mục bài tập.' }),
    })
  })

  const responseDanhMuc = page.waitForResponse((response) =>
    response.url().includes('/exercises') && response.status() === 500
  )
  await page.goto('/exercise')
  await responseDanhMuc

  await expect(page.getByRole('alert')).toContainText('Không thể tải danh mục bài tập')
})
