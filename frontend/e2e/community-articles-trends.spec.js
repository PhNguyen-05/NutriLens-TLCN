import { test, expect } from '@playwright/test'

const user = {
  id: 'e2e-surface-user',
  fullName: 'Người dùng kiểm thử',
  email: 'surface.user@example.test',
  role: 'user',
}

async function loginSession(page, currentUser = user) {
  // Mock mọi API nền để lỗi kết nối ngoài phạm vi không làm thay đổi phiên Redux.
  // Các route nghiệp vụ đăng ký sau sẽ được Playwright ưu tiên xử lý.
  await page.route('**/api/**', (route) => {
    if (new URL(route.request().url()).pathname.startsWith('/src/api/')) return route.continue()
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], posts: [], unreadCount: 0 }),
    })
  })
  await page.addInitScript(({ storedUser }) => {
    localStorage.setItem('nutrilens_access_token', 'surface-access-token')
    localStorage.setItem('nutrilens_refresh_token', 'surface-refresh-token')
    localStorage.setItem('nutrilens_user', JSON.stringify(storedUser))
  }, { storedUser: currentUser })
  await page.route('**/api/notifications**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: [], unreadCount: 0 }),
  }))
}

const article = {
  _id: 'blog-e2e-101',
  title: 'Dinh dưỡng cân bằng mỗi ngày',
  content: 'Hướng dẫn xây dựng bữa ăn cân bằng và đủ dưỡng chất.',
  category: 'Dinh dưỡng',
  categoryTags: ['Dinh dưỡng', 'Thói quen tốt'],
  tags: ['Thói quen tốt'],
  status: 'Đã xuất bản',
  isLiked: false,
  likeCount: 3,
  viewCount: 12,
  createdAt: '2026-06-01T00:00:00.000Z',
  publishedAt: '2026-06-01T00:00:00.000Z',
}

test('E2E-COM-001 | Guest tìm kiếm và mở feed Community công khai', async ({ page }) => {
  const searchQueries = []
  await page.route('**/api/community/posts**', async (route) => {
    const url = new URL(route.request().url())
    searchQueries.push(url.searchParams.get('search') || '')
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        posts: [{
          _id: 'guest-post-101',
          content: 'Chia sẻ bữa sáng lành mạnh',
          tag: 'Kinh nghiệm dinh dưỡng',
          authorId: { fullName: 'Thành viên E2E' },
          createdAt: '2026-06-01T00:00:00.000Z',
          likes: [],
          likeCount: 0,
          comments: [],
          commentCount: 0,
        }],
        topContributors: [],
        trendingRecipe: null,
      }),
    })
  })

  await page.goto('/community')
  await expect(page.getByRole('heading', { name: 'Cộng đồng NutriLens' })).toBeVisible()
  await expect(page.getByText('Chia sẻ bữa sáng lành mạnh')).toBeVisible()
  await page.getByRole('textbox', { name: 'Tìm kiếm cộng đồng' }).fill('bữa sáng')
  await page.getByRole('textbox', { name: 'Tìm kiếm cộng đồng' }).press('Enter')
  await expect.poll(() => searchQueries).toContain('bữa sáng')
  await expect(page.getByText('Chia sẻ bữa sáng lành mạnh')).toBeVisible()
})

test('E2E-COM-002 | User tải bảng tin Community và chuyển sang bài viết của mình', async ({ page }) => {
  await loginSession(page)
  await page.route('**/api/community/posts**', async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      posts: [{
        _id: 'user-post-101',
        content: 'Nhật ký luyện tập tuần này',
        tag: 'Quá trình tập luyện',
        authorId: { _id: user.id, fullName: user.fullName },
        createdAt: '2026-06-01T00:00:00.000Z',
        likes: [], likeCount: 0, comments: [], commentCount: 0,
      }],
      myStats: { postsCount: 1, totalLikes: 0 },
      topContributors: [],
      trendingRecipe: null,
    }),
  }))
  await page.route('**/api/community/sidebar-stats', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ topContributors: [], trendingRecipe: null }),
  }))

  await page.goto('/community')
  await expect(page.getByText('Nhật ký luyện tập tuần này')).toBeVisible()
  await page.getByRole('button', { name: /Bài viết của tôi/ }).click()
  await expect(page).toHaveURL(/filter=mine/)
  await expect(page.getByText('Nhật ký luyện tập tuần này')).toBeVisible()
})

test('E2E-COM-003 | User đăng bài, thích bài và thêm bình luận', async ({ page }) => {
  await loginSession(page)
  let postCreated = false
  let liked = false
  const comments = []
  await page.route('**/api/community/sidebar-stats', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ topContributors: [], trendingRecipe: null }),
  }))
  await page.route('**/api/community/posts**', async (route) => {
    const method = route.request().method()
    const path = new URL(route.request().url()).pathname
    if (method === 'POST' && path === '/api/community/posts') {
      postCreated = true
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ post: { _id: 'post-created-e2e', content: 'Chia sẻ bữa sáng đủ chất', authorId: { _id: user.id, fullName: user.fullName }, likes: [], comments: [], createdAt: new Date().toISOString() } }) })
      return
    }
    if (path.endsWith('/like')) {
      liked = !liked
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ isLiked: liked, likeCount: liked ? 1 : 0 }) })
      return
    }
    if (path.endsWith('/comments')) {
      comments.push({ _id: 'comment-e2e', content: 'Cảm ơn bạn đã chia sẻ', authorId: { _id: user.id, fullName: user.fullName } })
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ comments, commentCount: comments.length }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ posts: postCreated ? [{ _id: 'post-created-e2e', content: 'Chia sẻ bữa sáng đủ chất', authorId: { _id: user.id, fullName: user.fullName }, likes: liked ? [user.id] : [], likeCount: liked ? 1 : 0, comments, commentCount: comments.length, createdAt: new Date().toISOString() }] : [], myStats: { postsCount: postCreated ? 1 : 0, totalLikes: 0 }, topContributors: [], trendingRecipe: null }) })
  })

  await page.goto('/community')
  await page.getByRole('button', { name: 'Tạo bài viết mới' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tạo bài viết' })
  await dialog.locator('textarea').fill('Chia sẻ bữa sáng đủ chất')
  await dialog.getByRole('button', { name: 'Đăng bài' }).click()
  await expect.poll(() => postCreated).toBe(true)
  await expect(page.getByText('Chia sẻ bữa sáng đủ chất')).toBeVisible()
  await page.getByRole('button', { name: 'Thả tim' }).click()
  await page.getByRole('button', { name: 'Bình luận' }).click()
  await page.getByPlaceholder('Viết bình luận của bạn...').fill('Cảm ơn bạn đã chia sẻ')
  await page.getByTitle('Gửi bình luận').click()
  await expect(page.getByText('Cảm ơn bạn đã chia sẻ')).toBeVisible()
})

test('E2E-BLOG-001 | User tìm bài Blog, mở chi tiết, yêu thích và xem danh sách yêu thích', async ({ page }) => {
  await loginSession(page)
  let liked = false
  await page.route('**/api/blog**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/favorite')) {
      liked = !liked
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { isLiked: liked, likeCount: liked ? 4 : 3 } }) })
      return
    }
    if (route.request().method() === 'POST' && path.endsWith('/view')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { counted: true, viewCount: 13 } }) })
      return
    }
    const item = { ...article, isLiked: liked }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: path === '/api/blog' ? [item] : item }) })
  })

  await page.goto('/articles')
  await page.getByRole('textbox', { name: 'Tìm theo tiêu đề hoặc nội dung bài viết' }).fill('cân bằng')
  await page.getByRole('button', { name: 'Tìm kiếm' }).click()
  await page.getByRole('button', { name: /Dinh dưỡng cân bằng mỗi ngày/ }).click()
  await expect(page.getByRole('heading', { name: article.title })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm bài viết vào yêu thích' }).click()
  await expect(page.getByRole('button', { name: 'Bỏ yêu thích bài viết' })).toBeVisible()
  await page.getByRole('link', { name: 'Tất cả bài viết' }).click()
  await page.getByRole('button', { name: 'Xem bài viết yêu thích' }).click()
  await expect(page).toHaveURL(/\/articles\/favorites$/)
  await expect(page.getByRole('heading', { name: 'Bài viết yêu thích' }).first()).toBeVisible()
  await expect(page.getByText(article.title)).toBeVisible()
})

test('E2E-TRENDS-001 | User mở xu hướng và đổi khoảng thống kê', async ({ page }) => {
  await loginSession(page)
  const periods = []
  await page.route('**/api/profile/analytics**', async (route) => {
    periods.push(new URL(route.request().url()).searchParams.get('period'))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        kpiSummary: {}, macroAnalysis: {}, weightAnalysis: {}, exerciseAnalysis: {},
        mealAnalysis: {}, dayOfWeekAnalysis: [], dailyData: [],
        startDate: '2026-06-01', endDate: '2026-06-07', numDays: 7,
      }),
    })
  })
  await page.goto('/trends')
  await expect(page.getByRole('heading', { name: 'Chỉ số & Xu hướng' })).toBeVisible()
  await page.getByRole('group', { name: 'Chọn khoảng thời gian' }).getByRole('button').nth(1).click()
  await expect.poll(() => periods.length).toBeGreaterThan(1)
})
