import { test, expect } from '@playwright/test'

const hoSoMau = {
  fullName: 'Người dùng E2E',
  phone: '0901234567',
  gender: 'male',
  dateOfBirth: '1998-05-20',
  heightCm: 170,
  currentWeightKg: 65,
  activityLevel: 'moderate',
  healthGoal: 'maintain_weight',
}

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

async function mockTaiHoSo(page) {
  await page.route('**/api/profile/weight-logs', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ weightLogs: [] }),
    })
  })

  await page.route('**/api/profile', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ profile: hoSoMau, user: { ...hoSoMau, id: 'e2e-user-001' } }),
      })
      return
    }

    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          profile: { ...hoSoMau, ...route.request().postDataJSON() },
          user: { ...hoSoMau, id: 'e2e-user-001' },
          baselineStatus: { isLocked: false, inGracePeriod: false },
        }),
      })
      return
    }

    await route.continue()
  })
}

test('E2E-PROFILE-001 | Dương | lưu hồ sơ sức khỏe', async ({ page }) => {
  await taoPhien(page)
  await mockTaiHoSo(page)

  await page.goto('/profile')
  await page.getByLabel('Chiều cao').fill('170')
  await page.getByLabel(/Cân nặng mốc/).fill('66')
  await page.getByRole('button', { name: /lưu hồ sơ/i }).click()

  // Thông báo thành công trong UI có thể thay đổi theo nội dung cụ thể.
  await expect(page.getByText(/lưu hồ sơ và mục tiêu dinh dưỡng thành công/i)).toBeVisible()
})

test('E2E-PROFILE-002 | Âm | chiều cao vượt giới hạn hiển thị lỗi', async ({ page }) => {
  await taoPhien(page)
  await mockTaiHoSo(page)

  await page.goto('/profile')
  await page.getByLabel('Chiều cao').fill('251')
  await page.getByRole('button', { name: /lưu hồ sơ/i }).click()

  await expect(page.getByRole('alert')).toContainText('Chiều cao phải từ 100–250 cm.')
})

test('E2E-PROFILE-003 | Biên | chấp nhận chiều cao ở ngưỡng nhỏ nhất', async ({ page }) => {
  await taoPhien(page)
  await mockTaiHoSo(page)

  await page.goto('/profile')
  const inputChieuCao = page.getByLabel('Chiều cao')
  await inputChieuCao.fill('100')

  await expect(inputChieuCao).toHaveValue('100')
  await expect(page.getByText(/chiều cao phải từ 100–250 cm/i)).toHaveCount(0)
})
