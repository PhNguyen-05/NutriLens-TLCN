import { test, expect } from '@playwright/test'

// Chạy riêng với LIVE_API=1 và API_BASE_URL trỏ tới backend thật đã kết nối MongoDB.
test('backend live trả đúng hợp đồng public blog/community', async ({ request }) => {
  test.skip(process.env.LIVE_API !== '1', 'Set LIVE_API=1 to run against a real backend')
  const base = process.env.API_BASE_URL || 'http://127.0.0.1:5000/api'
  const [blog, community] = await Promise.all([
    request.get(`${base}/blog`),
    request.get(`${base}/community/posts`),
  ])
  expect(blog.ok()).toBeTruthy()
  expect(Array.isArray((await blog.json()).data)).toBeTruthy()
  expect(community.ok()).toBeTruthy()
})
