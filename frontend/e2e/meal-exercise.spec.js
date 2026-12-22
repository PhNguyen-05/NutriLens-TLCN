import { test, expect } from '@playwright/test'

async function taoPhien(page) {
  // Tránh request nền không liên quan gọi backend local và làm mất phiên test.
  await page.route('**/api/**', (route) => {
    if (new URL(route.request().url()).pathname.startsWith('/src/api/')) return route.continue()
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], logs: [], exercises: [], summary: {}, profile: null }),
    })
  })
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

test('E2E-MEAL-003 | User sửa và xóa bản ghi bữa ăn trên giao diện', async ({ page }) => {
  await taoPhien(page)
  const today = new Date().toLocaleDateString('sv-SE')
  const log = {
    _id: 'meal-log-e2e-003', foodName: 'Bún gà E2E', mealType: 'lunch', servings: 1,
    date: today, nutrition: { calories: 420, protein: 25, carbs: 48, fat: 12 },
  }
  let logs = [log]
  const mutations = []
  await page.route('**/api/food/meal-logs**', async (route) => {
    const method = route.request().method()
    if (method === 'PATCH') {
      const payload = route.request().postDataJSON()
      mutations.push({ method, payload })
      log.mealType = payload.mealType
      log.servings = payload.servings
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ log }) })
      return
    }
    if (method === 'DELETE') {
      mutations.push({ method })
      logs = []
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'Đã xóa' }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ logs, totals: { calories: 420, protein: 25, carbs: 48, fat: 12 } }) })
  })
  await page.route('**/api/profile', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ profile: null }) }))

  await page.goto('/meal-diary')
  await page.getByRole('button', { name: 'Sửa' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Bún gà E2E')
  await dialog.getByLabel('Loại bữa ăn').selectOption('dinner')
  await dialog.getByLabel('Khẩu phần').fill('1.5')
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect.poll(() => mutations.some((item) => item.method === 'PATCH')).toBe(true)
  await expect(page.getByText('Bún gà E2E')).toBeVisible()
  await page.locator('.fd-food-actions .fd-delete-button').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xác nhận xóa' }).click()
  await expect.poll(() => mutations.some((item) => item.method === 'DELETE')).toBe(true)
  await expect(page.getByText('Bún gà E2E')).toHaveCount(0)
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

test('E2E-EXERCISE-003 | Dương | ghi nhận bài tập và xem lại trong lịch sử', async ({ page }) => {
  await taoPhien(page)
  const exercise = {
    _id: 'exercise-e2e-001',
    name: 'Đi bộ nhanh E2E',
    category: 'cardio',
    intensity: 'Trung bình',
    met: 5,
    defaultDurationMinutes: 30,
    isActive: true,
  }
  const log = {
    _id: 'exercise-log-e2e-001',
    exerciseId: exercise._id,
    exerciseName: exercise.name,
    category: exercise.category,
    durationMinutes: 40,
    caloriesBurned: 175,
    date: new Date().toLocaleDateString('sv-SE'),
    time: '09:00',
  }
  let logs = []
  await page.route('**/api/exercises', async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ exercises: [exercise] }),
  }))
  await page.route('**/api/exercises/logs**', async (route) => {
    if (route.request().method() === 'POST') {
      logs = [log]
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ message: 'Ghi nhận bài tập thành công', log, dailyTotalCalories: 175 }) })
      return
    }
    if (route.request().method() === 'PATCH') {
      log.durationMinutes = Number(route.request().postDataJSON().durationMinutes)
      log.caloriesBurned = 200
      logs = [log]
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'Cập nhật bài tập thành công', log, dailyTotalCalories: 200 }) })
      return
    }
    if (route.request().method() === 'DELETE') {
      logs = []
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'Xóa bài tập thành công', updatedDailyCalories: 0 }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ logs, summary: { totalCalories: 175, totalMinutes: 40, totalWorkouts: logs.length }, currentWeightKg: 65 }) })
  })
  await page.route('**/api/profile', async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ profile: { currentWeightKg: 65 } }),
  }))

  await page.goto('/exercise')
  await page.getByRole('button', { name: 'Ghi nhận' }).click()
  const logDialog = page.getByRole('dialog')
  await expect(logDialog).toContainText('Đi bộ nhanh E2E')
  await logDialog.locator('input[type="number"]').first().fill('40')
  await page.getByRole('button', { name: 'Lưu bài tập' }).click()
  await expect(page.getByRole('alert')).toContainText('Ghi nhận bài tập thành công')
  await page.getByRole('button', { name: /Lịch sử tập luyện/ }).click()
  await expect(page.getByText('Đi bộ nhanh E2E')).toBeVisible()

  await page.getByTitle('Chỉnh sửa').click()
  const editDialog = page.getByRole('dialog')
  await editDialog.locator('input[type="number"]').first().fill('45')
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByText('45 phút')).toBeVisible()

  await page.getByTitle('Xóa').click()
  await page.getByRole('button', { name: 'Xác nhận xóa' }).click()
  await expect(page.getByText('Đi bộ nhanh E2E')).toHaveCount(0)
})

test('E2E-EXERCISE-004 | User tạo bài tập cá nhân từ danh mục', async ({ page }) => {
  await taoPhien(page)
  let submitted
  await page.route('**/api/exercises**', async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === 'POST' && url.pathname.endsWith('/custom')) {
      submitted = route.request().postDataJSON()
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({
        message: 'Tạo bài tập cá nhân thành công',
        exercise: { _id: 'custom-exercise-e2e', name: submitted.name, category: submitted.category, met: 3.5, isCustom: true },
      }) })
      return
    }
    const body = url.pathname.includes('/logs')
      ? { logs: [], summary: {}, currentWeightKg: 65 }
      : { exercises: [] }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })

  await page.goto('/exercise')
  await expect(page.getByRole('button', { name: 'Thêm bài tập' })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm bài tập' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Thêm bài tập mới')
  await dialog.getByPlaceholder('Ví dụ: Đá cầu, Nhảy hiện đại, Pilates, Leo núi...').fill('Pilates tại nhà E2E')
  await dialog.getByRole('button', { name: 'Lưu & Thêm vào danh mục' }).click()
  await expect.poll(() => submitted?.name).toBe('Pilates tại nhà E2E')
  await expect(page.getByRole('alert')).toContainText('Tạo bài tập cá nhân thành công')
})
