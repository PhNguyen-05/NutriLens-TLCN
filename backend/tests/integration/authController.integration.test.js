jest.mock('../../src/utils/mailer', () => ({ sendOtpEmail: jest.fn().mockResolvedValue({ messageId: 'auth-test-mail' }) }));

const User = require('../../src/models/User');
const OtpToken = require('../../src/models/OtpToken');
const { sendOtpEmail } = require('../../src/utils/mailer');
const { register, login } = require('../../src/controllers/authController');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createMockHttpContext } = require('../helpers/factory');

describe('Integration: authController register/login + User + OtpToken', () => {
  beforeAll(async () => { await connectTestDatabase(); await User.init(); await OtpToken.init(); });
  afterEach(async () => { await clearTestDatabase(); jest.clearAllMocks(); });
  afterAll(async () => { await closeTestDatabase(); });
  const run = async (handler, body) => {
    const ctx = createMockHttpContext({ body }); await handler(ctx.mockRequest, ctx.mockResponse); return ctx.mockResponse;
  };

  test('register [Dương] tạo user pending và OTP đã hash trong DB', async () => {
    const res = await run(register, { fullName: 'Người Đăng Ký', email: '  NEW@EXAMPLE.COM ', password: 'MatKhau@123', confirmPassword: 'MatKhau@123', healthDisclaimerAccepted: true });
    expect(res.statusCode).toBe(201);
    const user = await User.findOne({ email: 'new@example.com' });
    expect(user.status).toBe('pending'); expect(await OtpToken.findOne({ email: user.email })).not.toBeNull();
    expect(sendOtpEmail).toHaveBeenCalledTimes(1);
  });
  test('login [Dương] xác thực mật khẩu và lưu refresh token hash', async () => {
    const user = await createTestUser({ status: 'active' });
    const res = await run(login, { email: user.email, password: 'MatKhau@123' });
    expect(res.statusCode).toBe(200); expect(res.jsonPayload.accessToken).toBeTruthy();
    const saved = await User.findById(user.id); expect(saved.refreshTokens).toHaveLength(1);
    expect(saved.refreshTokens[0].tokenHash).not.toBe(res.jsonPayload.refreshToken);
  });
  test('register [Âm] từ chối email đã tồn tại và không tạo OTP mới', async () => {
    await createTestUser({ email: 'duplicate@example.com' });
    const res = await run(register, { fullName: 'Trùng', email: 'duplicate@example.com', password: 'MatKhau@123' });
    expect(res.statusCode).toBe(409); expect(sendOtpEmail).not.toHaveBeenCalled();
  });
  test('register [Âm] từ chối mật khẩu không đạt chính sách', async () => {
    const res = await run(register, { fullName: 'Sai mật khẩu', email: 'weak@example.com', password: 'weak' });
    expect(res.statusCode).toBe(400); expect(await User.countDocuments({ email: 'weak@example.com' })).toBe(0);
  });
  test('login [Âm] trả 401 khi mật khẩu sai và tăng loginAttempts trong DB', async () => {
    const user = await createTestUser({ status: 'active' });
    const res = await run(login, { email: user.email, password: 'SaiMatKhau@123' });
    expect(res.statusCode).toBe(401); expect((await User.findById(user.id)).loginAttempts).toBe(1);
  });
  test('login [Âm] không cấp token cho tài khoản pending dù mật khẩu đúng', async () => {
    const user = await createTestUser({ status: 'pending' });
    const res = await run(login, { email: user.email, password: 'MatKhau@123' });
    expect(res.statusCode).toBe(403); expect((await User.findById(user.id)).refreshTokens).toHaveLength(0);
  });
  test('register [Biên] chấp nhận họ tên đúng 70 ký tự', async () => {
    const res = await run(register, { fullName: 'A'.repeat(70), email: 'name-boundary@example.com', password: 'MatKhau@123' });
    expect(res.statusCode).toBe(201); expect((await User.findOne({ email: 'name-boundary@example.com' })).fullName).toHaveLength(70);
  });
  test('login [Biên] lần sai thứ năm khóa tài khoản 15 phút và reset bộ đếm', async () => {
    const user = await createTestUser({ status: 'active', loginAttempts: 4 });
    const before = Date.now(); const res = await run(login, { email: user.email, password: 'SaiMatKhau@123' });
    const saved = await User.findById(user.id);
    expect(res.statusCode).toBe(401); expect(saved.loginAttempts).toBe(0);
    expect(saved.lockUntil.getTime()).toBeGreaterThanOrEqual(before + 15 * 60 * 1000 - 1000);
  });
});
