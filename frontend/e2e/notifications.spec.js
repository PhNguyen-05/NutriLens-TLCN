import { test, expect } from '@playwright/test'

test('E2E-NOTIF-001 | User mở chi tiết, đánh dấu một và tất cả thông báo đã đọc', async ({ page }) => {
  await page.route('**/api/**', (route) => {
    if (new URL(route.request().url()).pathname.startsWith('/src/api/')) return route.continue()
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], unreadCount: 0 }),
    })
  })
  await page.addInitScript(() => {
    localStorage.setItem('nutrilens_access_token', 'notification-e2e-token')
    localStorage.setItem('nutrilens_refresh_token', 'notification-e2e-refresh')
    localStorage.setItem('nutrilens_user', JSON.stringify({ id: 'notification-user', fullName: 'Người dùng thông báo', email: 'notif@example.test', role: 'user' }))
  })
  let unreadCount = 2
  const patched = []
  const items = [
    { _id: 'notif-e2e-1', title: 'Yêu cầu món đã được duyệt', message: 'Món ăn của bạn đã được thêm vào danh mục.', type: 'system', isRead: false, createdAt: new Date().toISOString() },
    { _id: 'notif-e2e-2', title: 'Nhắc nhở cập nhật hồ sơ', message: 'Hãy cập nhật hồ sơ sức khỏe.', type: 'system', isRead: false, createdAt: new Date().toISOString() },
  ]
  await page.route('**/api/notifications**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'PATCH') {
      patched.push(path)
      if (path.endsWith('/read-all')) unreadCount = 0
      else unreadCount = Math.max(0, unreadCount - 1)
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, unreadCount }) })
      return
    }
    if (path.endsWith('/unread-count')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, unreadCount }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: items, unreadCount, pagination: { hasMore: false } }) })
  })

  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Thông báo', exact: true }).click({ force: true })
  await expect(page.getByRole('region', { name: 'Danh sách thông báo' })).toContainText('Yêu cầu món đã được duyệt')
  await page.getByText('Yêu cầu món đã được duyệt').click()
  await expect(page.getByRole('dialog')).toContainText('Món ăn của bạn đã được thêm vào danh mục.')
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng' }).last().click()
  await page.getByRole('button', { name: 'Thông báo', exact: true }).click({ force: true })
  await page.getByTitle('Đánh dấu tất cả là đã đọc').click()
  await expect.poll(() => patched).toContain('/api/notifications/read-all')
  await expect(page.getByRole('button', { name: 'Thông báo', exact: true })).not.toHaveAttribute('title', /chưa đọc/)
})
