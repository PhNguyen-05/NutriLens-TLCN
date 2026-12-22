import { test, expect } from '@playwright/test'

const nguoiDung = {
  id: 'e2e-user-001',
  fullName: 'Người dùng E2E',
  email: 'e2e.user@example.com',
  role: 'user',
}

const quanTriVien = {
  id: 'e2e-admin-001',
  fullName: 'Quản trị viên E2E',
  email: 'e2e.admin@example.com',
  role: 'admin',
}

async function taoPhien(page, user = nguoiDung) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url()
    // Glob cũng khớp module frontend `/src/api/...`; chỉ mock request API backend.
    if (new URL(url).pathname.startsWith('/src/api/')) {
      await route.continue()
      return
    }
    if (url.includes('/api/profile/dashboard-stats')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          isToday: true,
          profile: { heightCm: 170, currentWeightKg: 65, healthMetrics: { bmi: 22.5, tdee: 2000 } },
          baselineStatus: { isLocked: false, inGracePeriod: false },
          meals: [],
          latestMeals: [],
          exercises: [],
          netCalories: 0,
          avgDeficit: 0,
          weeklySeries: [],
        }),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [],
        items: [],
        posts: [],
        users: [],
        foods: [],
        exercises: [],
        unreadCount: 0,
        profile: null,
      }),
    })
  })
  await page.addInitScript(({ currentUser }) => {
    localStorage.setItem('nutrilens_access_token', 'e2e-access-token')
    localStorage.setItem('nutrilens_refresh_token', 'e2e-refresh-token')
    localStorage.setItem('nutrilens_user', JSON.stringify(currentUser))
  }, { currentUser: user })
}

test('E2E-AUTH-001 | Dương | đăng nhập user và mở dashboard', async ({ page }) => {
  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        accessToken: 'e2e-access-token',
        refreshToken: 'e2e-refresh-token',
        user: nguoiDung,
      }),
    })
  })

  await page.goto('/login')
  await page.getByLabel('Email').fill(nguoiDung.email)
  await page.getByRole('textbox', { name: 'Mật khẩu' }).fill('MatKhauE2E!123')
  await page.getByRole('button', { name: /đăng nhập/i }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
})

test('E2E-AUTH-002 | Âm | đăng nhập sai thông tin hiển thị lỗi', async ({ page }) => {
  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Email hoặc mật khẩu không đúng.' }),
    })
  })

  await page.goto('/login')
  await page.getByLabel('Email').fill('sai@example.com')
  await page.getByRole('textbox', { name: 'Mật khẩu' }).fill('SaiMatKhau!123')
  await page.getByRole('button', { name: /đăng nhập/i }).click()

  await expect(page.getByText('Email hoặc mật khẩu không đúng.')).toBeVisible()
})

test('E2E-AUTH-003 | Biên | user thường không được mở trang admin', async ({ page }) => {
  await taoPhien(page, nguoiDung)

  await page.goto('/admin', { waitUntil: 'domcontentloaded' })

  // Route guard của NutriLens chuyển user thường về dashboard.
  await expect(page).toHaveURL(/\/dashboard$/)
})

test('E2E-AUTH-004 | Dương | admin mở được trang quản trị', async ({ page }) => {
  await taoPhien(page, quanTriVien)

  await page.goto('/admin', { waitUntil: 'domcontentloaded' })

  await expect(page).toHaveURL(/\/admin$/)
})

test('E2E-AUTH-005 | Âm | đăng ký thiếu thông tin không gửi request', async ({ page }) => {
  let daGuiRequestDangKy = false
  await page.route('**/api/auth/register', async (route) => {
    daGuiRequestDangKy = true
    await route.fulfill({ status: 201, contentType: 'application/json', body: '{}' })
  })

  await page.goto('/register')
  await page.getByRole('button', { name: 'Đăng ký tài khoản' }).click()

  await expect(page.getByText('Vui lòng nhập họ và tên.')).toBeVisible()
  expect(daGuiRequestDangKy).toBe(false)
})

test('E2E-AUTH-006 | Dương | đăng ký hợp lệ chuyển sang xác thực OTP', async ({ page }) => {
  await page.route('**/api/auth/register', async (route) => {
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ email: 'e2e.register@example.com', message: 'Mã xác thực đã gửi.' }),
    })
  })

  await page.goto('/register')
  await page.getByLabel('Họ và tên').fill('Người dùng E2E')
  await page.getByRole('textbox', { name: /^Email/ }).fill('e2e.register@example.com')
  await page.getByLabel('Ngày sinh').fill('20/05/1998')
  await page.getByLabel('Giới tính').selectOption({ index: 1 })
  await page.getByLabel(/^Mật khẩu/).fill('MatKhauE2E!123')
  await page.getByLabel(/^Xác nhận/).fill('MatKhauE2E!123')
  await page.getByLabel(/Tôi xác nhận đủ điều kiện sức khỏe/).check()
  await page.getByRole('button', { name: 'Đăng ký tài khoản' }).click()

  await expect(page.getByText(/xác thực email/i)).toBeVisible()
  await expect(page.getByText('Mã xác thực đã gửi.')).toBeVisible()
})
