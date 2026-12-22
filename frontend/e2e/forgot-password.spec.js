import { test, expect } from '@playwright/test'

test('E2E-FP-001 | Dương | khôi phục mật khẩu qua 3 bước thành công', async ({ page }) => {
  await page.route('**/api/auth/forgot-password', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Mã OTP đã được gửi đến email của bạn.' }),
    })
  })

  await page.route('**/api/auth/verify-otp', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Xác thực OTP thành công', resetToken: 'reset-tok-e2e' }),
    })
  })

  await page.route('**/api/auth/reset-password', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Đặt lại mật khẩu thành công' }),
    })
  })

  await page.goto('/forgot-password')
  await page.getByRole('textbox', { name: 'Email' }).fill('user.fp@example.com')
  await page.getByRole('button', { name: 'Gửi mã OTP' }).click()

  await expect(page.getByText(/Mã OTP đã được gửi đến/i).first()).toBeVisible()
  const otpInputs = page.getByRole('textbox', { name: /Ký tự OTP thứ/i })
  for (let i = 0; i < 6; i += 1) {
    await otpInputs.nth(i).fill(String(i + 1))
  }

  await page.getByRole('button', { name: 'Xác nhận OTP' }).click()
  await expect(page.getByRole('textbox', { name: 'Mật khẩu mới', exact: true })).toBeVisible()

  await page.getByRole('textbox', { name: 'Mật khẩu mới', exact: true }).fill('MatKhauMoi@123')
  await page.getByRole('textbox', { name: 'Xác nhận mật khẩu mới' }).fill('MatKhauMoi@123')
  await page.getByRole('button', { name: /đặt lại mật khẩu|lưu mật khẩu|xác nhận/i }).click()

  await expect(page.getByText(/thành công/i).first()).toBeVisible()
})

test('E2E-FP-002 | Âm | nhập OTP sai khi quên mật khẩu hiển thị lỗi', async ({ page }) => {
  await page.route('**/api/auth/forgot-password', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Mã OTP đã được gửi.' }),
    })
  })

  await page.route('**/api/auth/verify-otp', async (route) => {
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Mã OTP không chính xác.' }),
    })
  })

  await page.goto('/forgot-password')
  await page.getByRole('textbox', { name: 'Email' }).fill('user.fp@example.com')
  await page.getByRole('button', { name: 'Gửi mã OTP' }).click()

  const otpInputs = page.getByRole('textbox', { name: /Ký tự OTP thứ/i })
  for (let i = 0; i < 6; i += 1) {
    await otpInputs.nth(i).fill('0')
  }

  await page.getByRole('button', { name: 'Xác nhận OTP' }).click()
  await expect(page.getByText('Mã OTP không chính xác.')).toBeVisible()
})
