import { test, expect } from '@playwright/test'

const admin = {
  id: 'e2e-admin-surfaces',
  fullName: 'Quản trị viên E2E',
  email: 'admin.surfaces@example.test',
  role: 'admin',
}

async function taoPhienAdmin(page) {
  await page.addInitScript(({ currentAdmin }) => {
    localStorage.setItem('nutrilens_access_token', 'admin-surface-access')
    localStorage.setItem('nutrilens_refresh_token', 'admin-surface-refresh')
    localStorage.setItem('nutrilens_user', JSON.stringify(currentAdmin))
  }, { currentAdmin: admin })
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.startsWith('/src/api/')) return route.continue()

    let body = {
      success: true,
      data: [],
      users: [],
      foods: [],
      exercises: [],
      requests: [],
      posts: [],
      admins: [],
      counts: { all: 0, User: 0, FoodItem: 0, Request: 0, Exercise: 0, Post: 0, CommunityPost: 0 },
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      summary: { total: 0, active: 0, locked: 0, local: 0, google: 0, hidden: 0, totalLogs: 0, categoryCounts: {}, pending: 0, approved: 0, rejected: 0 },
      demographics: { total: 0, gender: { female: 0, male: 0, other: 0, unknown: 0 }, ages: { under18: 0, '18-24': 0, '25-34': 0, '35-44': 0, '45-54': 0, '55+': 0, unknown: 0 } },
    }
    if (path.endsWith('/admin/community/stats')) body = { postsToday: 0, reportedPosts: 0 }
    if (path.endsWith('/admin/community/posts')) body = { data: [], counts: { all: 0, displaying: 0, reported: 0, hidden: 0 }, pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } }
    if (path.endsWith('/admin/foods/groups')) body = { success: true, data: [] }

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
}

test('E2E-ADMIN-001 | Admin mở các màn hình quản trị chức năng', async ({ page }) => {
  await taoPhienAdmin(page)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()

  const screens = [
    ['Quản lý người dùng', 'Quản lý người dùng'],
    ['Danh mục món ăn', 'Quản lý danh mục món ăn'],
    ['Yêu cầu bổ sung món', 'Duyệt yêu cầu bổ sung món ăn'],
    ['Quản lý bài tập', 'Quản lý danh mục bài tập'],
    ['Kiểm duyệt cộng đồng', 'Kiểm duyệt bài đăng Community'],
    ['Blog y khoa', 'Quản lý Blog Y khoa'],
    ['Thống kê & Báo cáo', 'Thống kê người dùng'],
  ]

  for (const [menu, heading] of screens) {
    await page.getByRole('button', { name: new RegExp(menu) }).click()
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  }
})

test('E2E-ADMIN-002 | Admin lọc danh sách người dùng và mở chi tiết', async ({ page }) => {
  await taoPhienAdmin(page)
  const target = { _id: 'user-detail-e2e', fullName: 'Nguyễn Minh E2E', email: 'minh.e2e@example.test', status: 'active', authProvider: 'local', createdAt: '2026-06-01T00:00:00.000Z' }
  const searches = []
  await page.route('**/api/admin/users**', async (route) => {
    const url = new URL(route.request().url())
    searches.push(url.searchParams.get('search') || '')
    const body = url.pathname.endsWith(target._id)
      ? { data: target }
      : { data: [target], pagination: { page: 1, total: 1, totalPages: 1 }, summary: { total: 1, active: 1, locked: 0, pending: 0, local: 1, google: 0 } }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: /Quản lý người dùng/ }).click()
  await expect(page.getByText('Nguyễn Minh E2E')).toBeVisible()
  await page.getByRole('textbox', { name: 'Tìm theo tên hoặc email' }).fill('minh.e2e')
  await expect.poll(() => searches.includes('minh.e2e')).toBe(true)
  await page.getByRole('button', { name: 'Chi tiết' }).click()
  await expect(page.getByRole('dialog')).toContainText('minh.e2e@example.test')
})

test('E2E-ADMIN-003 | Admin tạo bản nháp Blog từ màn hình quản trị', async ({ page }) => {
  await taoPhienAdmin(page)
  let savedPayload
  await page.route('**/api/admin/blog**', async (route) => {
    if (route.request().method() === 'POST') {
      savedPayload = route.request().postDataJSON()
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ data: { _id: 'new-blog-e2e', ...savedPayload, createdAt: new Date().toISOString() }, message: 'Đã lưu bản nháp' }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Blog y khoa' }).click()
  await page.getByRole('button', { name: 'Thêm bài viết mới' }).click()
  await page.getByPlaceholder('Nhập tiêu đề rõ ràng, dễ tìm kiếm').fill('Bản nháp dinh dưỡng E2E')
  await page.getByPlaceholder('Biên soạn nội dung y khoa chính xác, dễ hiểu...').fill('Nội dung kiểm thử bản nháp Blog.')
  await page.getByRole('combobox', { name: 'Chuyên mục' }).selectOption({ index: 1 })
  await page.getByRole('button', { name: 'Lưu nháp' }).click()
  await expect.poll(() => savedPayload?.status).toBe('Nháp')
  await expect(page.getByRole('status')).toContainText('Đã tạo bài viết nháp')
})

test('E2E-ADMIN-004 | Admin lọc hàng chờ và mở chi tiết báo cáo Community', async ({ page }) => {
  await taoPhienAdmin(page)
  const filters = []
  let moderationPayload
  await page.route('**/api/admin/community/posts**', async (route) => {
    if (route.request().method() === 'PATCH') {
      moderationPayload = route.request().postDataJSON()
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) })
      return
    }
    const url = new URL(route.request().url())
    filters.push(url.searchParams.get('filter'))
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      data: [{ _id: 'reported-post-e2e', content: 'Nội dung cần kiểm duyệt', tag: 'Chia sẻ chung', status: 'hidden',
        authorId: { _id: 'reported-user-e2e', fullName: 'Người đăng E2E' }, createdAt: '2026-06-01T00:00:00.000Z',
        pendingReportCount: 1, reportDetails: [{ reporter: 'Thành viên E2E', reason: 'Spam', note: 'Bài quảng cáo' }] }],
      counts: { all: 1, displaying: 0, reported: 1, hidden: 1 }, pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Kiểm duyệt cộng đồng' }).click()
  await expect(page.getByText('Nội dung cần kiểm duyệt').first()).toBeVisible()
  await page.getByRole('tab', { name: /Báo cáo/ }).click()
  await expect.poll(() => filters).toContain('reported')
  await page.getByRole('button', { name: /Nội dung cần kiểm duyệt/ }).click()
  await expect(page.getByRole('region', { name: 'Thông tin báo cáo' })).toContainText('Bài quảng cáo')
  await expect(page.locator('.cm-action-grid button.keep')).toBeVisible()
  await page.locator('.cm-action-grid button.keep').click()
  const reviewDialog = page.getByRole('dialog', { name: 'Giữ bài đăng' })
  await reviewDialog.locator('select').selectOption({ index: 1 })
  await reviewDialog.locator('button.cm-keep-submit').click()
  await expect.poll(() => moderationPayload?.action).toBe('keep')
})

test('E2E-ADMIN-005 | Admin đổi kỳ thống kê User và lọc bảng dữ liệu', async ({ page }) => {
  await taoPhienAdmin(page)
  const queries = []
  await page.route('**/api/admin/users**', async (route) => {
    const url = new URL(route.request().url())
    queries.push({ from: url.searchParams.get('from'), to: url.searchParams.get('to'), status: url.searchParams.get('status') })
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      data: [{ _id: 'analytics-user-e2e', fullName: 'Lê Thống kê', email: 'stats@example.test', status: 'active', createdAt: '2026-06-01T00:00:00.000Z' }],
      pagination: { page: 1, total: 1, totalPages: 1 },
      analytics: { totalBeforeRange: 0, previousPeriodRegistrations: 0, dailyRegistrations: [{ date: '2026-06-01', count: 1 }] },
    }) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Thống kê & Báo cáo' }).click()
  await expect(page.getByRole('heading', { name: 'Thống kê người dùng' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Biểu đồ số người dùng đăng ký/ })).toBeVisible()
  await page.getByRole('button', { name: 'Theo tháng' }).click()
  await expect(page.getByRole('button', { name: 'Theo tháng' })).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('combobox', { name: 'Lọc trạng thái' }).selectOption('active')
  await expect.poll(() => queries.some((query) => query.status === 'active')).toBe(true)
  await expect(page.getByText('Lê Thống kê')).toBeVisible()
})

test('E2E-ADMIN-006 | Admin tạo bài tập hệ thống', async ({ page }) => {
  await taoPhienAdmin(page)
  let createdExercise
  await page.route('**/api/admin/exercises**', async (route) => {
    if (route.request().method() === 'POST') {
      createdExercise = route.request().postDataJSON()
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: { _id: 'admin-exercise-e2e', ...createdExercise } }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], pagination: { page: 1, total: 0, totalPages: 1 }, summary: { total: 0, active: 0, hidden: 0, totalLogs: 0, categoryCounts: {} } }) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Quản lý bài tập' }).click()
  await page.getByRole('button', { name: 'Thêm bài tập mới' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('TÊN BÀI TẬP').fill('Đạp xe E2E')
  await dialog.getByLabel('GIÁ TRỊ MET').fill('6.5')
  await dialog.getByRole('button', { name: 'Lưu bài tập' }).click()
  await expect.poll(() => createdExercise?.name).toBe('Đạp xe E2E')
  await expect(page.getByRole('alert')).toContainText('Lưu thông tin bài tập thành công')
})

test('E2E-ADMIN-007 | Admin xuất bản hàng loạt bài Blog đã chọn', async ({ page }) => {
  await taoPhienAdmin(page)
  let bulkPayload
  const posts = [
    { _id: 'bulk-blog-a', title: 'Bài nháp A E2E', content: 'Nội dung bài A.', category: 'Dinh dưỡng', categoryTags: ['Dinh dưỡng'], status: 'Nháp', authorName: 'Admin E2E', updatedAt: '2026-06-01T00:00:00.000Z' },
    { _id: 'bulk-blog-b', title: 'Bài nháp B E2E', content: 'Nội dung bài B.', category: 'Sức khỏe', categoryTags: ['Sức khỏe'], status: 'Nháp', authorName: 'Admin E2E', updatedAt: '2026-06-02T00:00:00.000Z' },
  ]
  await page.route('**/api/admin/blog**', async (route) => {
    if (route.request().method() === 'PATCH' && new URL(route.request().url()).pathname.endsWith('/bulk-status')) {
      bulkPayload = route.request().postDataJSON()
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: posts.map((post) => ({ ...post, status: bulkPayload.status })) }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: posts }) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Blog y khoa' }).click()
  await expect(page.getByText('Bài nháp A E2E')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Chọn tất cả bài viết trên trang' }).check()
  await page.getByRole('button', { name: /Xuất bản/ }).click()
  await expect.poll(() => bulkPayload?.ids?.length).toBe(2)
  expect(bulkPayload.status).toBe('Đã xuất bản')
  await expect(page.getByRole('status')).toContainText('2 bài viết')
})

test('E2E-ADMIN-008 | Admin thêm nhóm món ăn mới (UC42)', async ({ page }) => {
  await taoPhienAdmin(page)
  let createdGroupPayload = null
  const groups = []

  await page.route('**/api/admin/foods/groups**', async (route) => {
    if (route.request().method() === 'POST') {
      createdGroupPayload = route.request().postDataJSON()
      const newGroup = {
        _id: 'grp-e2e-1',
        name: createdGroupPayload.name,
        description: createdGroupPayload.description || '',
        foodCount: 0,
        sampleFoods: [],
      }
      groups.push(newGroup)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: newGroup, message: `Tạo nhóm món ăn "${newGroup.name}" thành công` }),
      })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: groups }) })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Danh mục món ăn' }).click()
  await expect(page.getByRole('heading', { name: 'Quản lý danh mục món ăn', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Quản lý nhóm/i }).click()
  await expect(page.getByPlaceholder(/Tên nhóm mới/i)).toBeVisible()
  await page.getByPlaceholder(/Tên nhóm mới/i).fill('Món chay E2E')
  await page.getByRole('button', { name: /Thêm nhóm/i }).click()

  await expect.poll(() => createdGroupPayload?.name).toBe('Món chay E2E')
  await expect(page.getByRole('dialog').getByText('Món chay E2E').first()).toBeVisible()
})

test('E2E-ADMIN-009 | Admin từ chối yêu cầu bổ sung món ăn (UC48)', async ({ page }) => {
  await taoPhienAdmin(page)
  let rejectPayload = null
  const pendingReq = {
    _id: 'req-e2e-1',
    requestCode: 'REQ-0001',
    foodName: 'Chè dưỡng nhan E2E',
    name: 'Chè dưỡng nhan E2E',
    requestType: 'addition',
    status: 'pending',
    caloriesPer100g: 150,
    proteinPer100g: 3,
    carbPer100g: 30,
    fatPer100g: 2,
    user: { fullName: 'Người dùng Test', email: 'user.test@example.com' },
    createdAt: '2026-06-01T00:00:00.000Z',
  }

  await page.route('**/api/admin/food-requests**', async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === 'POST' && url.pathname.endsWith('/reject')) {
      rejectPayload = route.request().postDataJSON()
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, message: 'Đã từ chối yêu cầu bổ sung món ăn thành công' }),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [pendingReq],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        summary: { total: 1, pending: 1, approved: 0, rejected: 0 },
      }),
    })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Yêu cầu bổ sung món' }).first().click()
  await expect(page.getByText('Chè dưỡng nhan E2E')).toBeVisible()
  await page.getByTitle('Từ chối yêu cầu').click()
  await page.getByPlaceholder('Nhập lý do từ chối chi tiết...').fill('Thông tin dinh dưỡng chưa rõ ràng')
  await page.getByRole('button', { name: /Xác nhận từ chối/i }).click()

  await expect.poll(() => rejectPayload?.reason).toBe('Thông tin dinh dưỡng chưa rõ ràng')
  await expect(page.getByText(/Đã từ chối yêu cầu bổ sung món ăn thành công/i).first()).toBeVisible()
})
