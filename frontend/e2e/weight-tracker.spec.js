import { test, expect } from '@playwright/test'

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

async function mockWeightApi(page) {
  const today = new Date().toISOString().slice(0, 10)
  const profile = {
    heightCm: 170,
    currentWeightKg: 65,
    currentWeightRecordedDate: today,
    activityLevel: 'moderate',
    healthGoal: 'maintain_weight',
    healthMetrics: { bmi: 22.49, bmiCategory: 'Bình thường', bmr: 1600, tdee: 2480 },
  }
  const baselineStatus = { isLocked: true, inGracePeriod: false, daysRemaining: 14, canReviewMilestone: false }

  await page.route('**/api/notifications**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], unreadCount: 0 }) })
  })

  await page.route('**/api/profile/weight-logs', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ weightLogs: [], baselineStatus }),
      })
      return
    }
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          weightLog: {
            _id: 'wlog-1',
            weightKg: body.weightKg,
            recordedDate: body.recordedDate,
            loggedAt: new Date().toISOString(),
            updateCount: 0,
            editHistory: [{ weightKg: body.weightKg, loggedAt: new Date().toISOString() }],
          },
          profile,
          baselineStatus,
          canReviewMilestone: false,
        }),
      })
      return
    }
    await route.continue()
  })

  await page.route('**/api/profile', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ profile, baselineStatus }),
    })
  })
}

test('E2E-WEIGHT-001 | Dương | mở trang theo dõi cân nặng và ghi nhận cân nặng mới', async ({ page }) => {
  await taoPhien(page)
  await mockWeightApi(page)

  await page.goto('/weight-tracker')
  await expect(page.getByRole('heading', { name: /Tiến Trình & Cân Nặng/i })).toBeVisible()

  await page.getByRole('button', { name: /Ghi nhận cân nặng/i }).click()
  await page.getByRole('spinbutton', { name: 'Cân nặng (kg)' }).fill('64.5')
  await page.getByRole('button', { name: 'Lưu bản ghi' }).click()

  await expect(page.getByText(/Đã ghi nhận 64\.5 kg/i)).toBeVisible()
})

test('E2E-WEIGHT-002 | Âm | cân nặng ngoài khoảng 20-300 kg hiển thị lỗi validation', async ({ page }) => {
  await taoPhien(page)
  await mockWeightApi(page)

  await page.goto('/weight-tracker')
  await page.getByRole('button', { name: /Ghi nhận cân nặng/i }).click()
  await page.getByRole('spinbutton', { name: 'Cân nặng (kg)' }).fill('500')
  await page.getByRole('button', { name: 'Lưu bản ghi' }).click()

  await expect(page.getByText(/20–300 kg|20 đến 300/i)).toBeVisible()
})
