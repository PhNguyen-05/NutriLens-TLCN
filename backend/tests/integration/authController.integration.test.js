jest.mock('../../src/utils/mailer', () => ({ sendOtpEmail: jest.fn().mockResolvedValue({ messageId: 'auth-test-mail' }) }));
var mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: (...args) => mockVerifyIdToken(...args) })),
}));

const User = require('../../src/models/User');
const OtpToken = require('../../src/models/OtpToken');
const { sendOtpEmail } = require('../../src/utils/mailer');
const { register, login, googleLogin, verifyOtp, resendOtp, refreshAccessToken, logout, forgotPassword, resetPassword } = require('../../src/controllers/authController');
const { signResetPasswordToken, signRefreshToken } = require('../../src/utils/jwt');
const { issueOrUpdateOtp } = require('../../src/services/otpService');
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
    const res = await run(register, { fullName: 'Người Đăng Ký', email: '  NEW@EXAMPLE.COM ', password: 'MatKhau@123', confirmPassword: 'MatKhau@123', dateOfBirth: '2000-01-01', healthDisclaimerAccepted: true });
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
    const res = await run(register, { fullName: 'Trùng', email: 'duplicate@example.com', password: 'MatKhau@123', dateOfBirth: '2000-01-01', healthDisclaimerAccepted: true });
    expect(res.statusCode).toBe(409); expect(sendOtpEmail).not.toHaveBeenCalled();
  });
  test('register [Âm] từ chối mật khẩu không đạt chính sách', async () => {
    const res = await run(register, { fullName: 'Sai mật khẩu', email: 'weak@example.com', password: 'weak' });
    expect(res.statusCode).toBe(400); expect(await User.countDocuments({ email: 'weak@example.com' })).toBe(0);
  });
  test('register [Âm] validate thông tin thiếu, disclaimer, tên dài và xác nhận mật khẩu lệch', async () => {
    expect((await run(register, {})).statusCode).toBe(400);
    expect((await run(register, { fullName: 'A', email: 'disclaimer@example.com', password: 'MatKhau@123', healthDisclaimerAccepted: false })).statusCode).toBe(400);
    expect((await run(register, { fullName: 'A'.repeat(71), email: 'long@example.com', password: 'MatKhau@123' })).statusCode).toBe(400);
    expect((await run(register, { fullName: 'A', email: 'mismatch@example.com', password: 'MatKhau@123', confirmPassword: 'KhacMatKhau@123', dateOfBirth: '2000-01-01', healthDisclaimerAccepted: true })).statusCode).toBe(400);
    expect((await run(register, { fullName: 'A', email: 'under18@example.com', password: 'MatKhau@123', confirmPassword: 'MatKhau@123', dateOfBirth: '2015-01-01', healthDisclaimerAccepted: true })).statusCode).toBe(400);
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
    const res = await run(register, { fullName: 'A'.repeat(70), email: 'name-boundary@example.com', password: 'MatKhau@123', dateOfBirth: '2000-01-01', healthDisclaimerAccepted: true });
    expect(res.statusCode).toBe(201); expect((await User.findOne({ email: 'name-boundary@example.com' })).fullName).toHaveLength(70);
  });
  test('login [Biên] lần sai thứ năm khóa tài khoản 15 phút và reset bộ đếm', async () => {
    const user = await createTestUser({ status: 'active', loginAttempts: 4 });
    const before = Date.now(); const res = await run(login, { email: user.email, password: 'SaiMatKhau@123' });
    const saved = await User.findById(user.id);
    expect(res.statusCode).toBe(401); expect(saved.loginAttempts).toBe(0);
    expect(saved.lockUntil.getTime()).toBeGreaterThanOrEqual(before + 15 * 60 * 1000 - 1000);
  });

  test('TC-AUTH-006 [Dương] forgot-password phản hồi trung tính và phát hành OTP reset', async () => {
    const user = await createTestUser({ email: 'reset@example.com' });
    const res = await run(forgotPassword, { email: ` ${user.email.toUpperCase()} ` });
    expect(res.statusCode).toBe(200);
    expect(await OtpToken.findOne({ email: user.email, purpose: 'reset' })).not.toBeNull();
    expect(sendOtpEmail).toHaveBeenCalledTimes(1);
  });

  test('TC-AUTH-007 [Âm/Dương] reset từ chối token sai, rồi đổi mật khẩu và thu hồi refresh token', async () => {
    const user = await createTestUser({ email: 'reset-valid@example.com' });
    user.refreshTokens = [{ tokenHash: 'old-session-hash', expiresAt: new Date(Date.now() + 86400000) }];
    await user.save();
    const invalid = await run(resetPassword, { email: user.email, resetToken: 'bad-token', newPassword: 'MoiMatKhau@123', confirmNewPassword: 'MoiMatKhau@123' });
    expect(invalid.statusCode).toBe(401);
    const valid = await run(resetPassword, { email: user.email, resetToken: signResetPasswordToken({ email: user.email }), newPassword: 'MoiMatKhau@123', confirmNewPassword: 'MoiMatKhau@123' });
    expect(valid.statusCode).toBe(200);
    const saved = await User.findById(user.id);
    expect(saved.refreshTokens).toHaveLength(0);
    expect((await run(login, { email: user.email, password: 'MoiMatKhau@123' })).statusCode).toBe(200);
  });

  test('verifyOtp/resendOtp [Dương/Âm] xác thực OTP reset và xử lý thiếu thông tin', async () => {
    const user = await createTestUser({ email: 'otp-reset@example.com' });
    const missing = await run(verifyOtp, {});
    expect(missing.statusCode).toBe(400);
    await issueOrUpdateOtp({ email: user.email, purpose: 'reset', isResend: false });
    const otp = sendOtpEmail.mock.calls.at(-1)[1];
    const verified = await run(verifyOtp, { email: user.email, otp, purpose: 'reset' });
    expect(verified.statusCode).toBe(200);
    expect(verified.jsonPayload.resetToken).toBeTruthy();
    expect((await run(resendOtp, {})).statusCode).toBe(400);
  });

  test('refresh/logout [Dương/Âm] xoay vòng refresh token và thu hồi session', async () => {
    const user = await createTestUser();
    const oldToken = signRefreshToken({ id: user.id, jti: 'auth-integration-old' });
    const crypto = require('crypto');
    user.refreshTokens = [{ tokenHash: crypto.createHash('sha256').update(oldToken).digest('hex'), expiresAt: new Date(Date.now() + 86400000) }];
    await user.save();
    const refreshed = await run(refreshAccessToken, { refreshToken: oldToken });
    expect(refreshed.statusCode).toBe(200);
    expect(refreshed.jsonPayload.refreshToken).not.toBe(oldToken);
    const replay = await run(refreshAccessToken, { refreshToken: oldToken });
    expect(replay.statusCode).toBe(401);
    const logoutCtx = createMockHttpContext({ body: { refreshToken: refreshed.jsonPayload.refreshToken }, user: { id: user.id } });
    await logout(logoutCtx.mockRequest, logoutCtx.mockResponse);
    expect(logoutCtx.mockResponse.statusCode).toBe(200);
    expect((await User.findById(user.id)).refreshTokens).toHaveLength(0);
  });
  test('refreshAccessToken [Âm] khóa user thu hồi mọi refresh session', async () => {
    const user = await createTestUser({ status: 'locked' });
    const token = signRefreshToken({ id: user.id, jti: 'locked-refresh' });
    user.refreshTokens = [{ tokenHash: require('crypto').createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 86400000) }];
    await user.save();
    const result = await run(refreshAccessToken, { refreshToken: token });
    expect(result.statusCode).toBe(403);
    expect((await User.findById(user.id)).refreshTokens).toHaveLength(0);
  });

  test('TC-AUTH-008/009 [Dương/Âm] Google credential tạo user sau đồng ý và từ chối credential sai', async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error('invalid Google credential'));
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    const bad = await run(googleLogin, { idToken: 'bad' });
    expect(bad.statusCode).toBe(401);
    expect(errorLog).toHaveBeenCalledWith('[googleLogin] verifyIdToken error:', 'invalid Google credential');
    mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ email: 'google-new@example.com', email_verified: true, name: 'Google New' }) });
    const needsConsent = await run(googleLogin, { idToken: 'valid' });
    expect(needsConsent.statusCode).toBe(200);
    expect(needsConsent.jsonPayload.requiresHealthDisclaimer).toBe(true);
    expect(await User.findOne({ email: 'google-new@example.com' })).toBeNull();
    mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ email: 'google-new@example.com', email_verified: true, name: 'Google New' }) });
    const accepted = await run(googleLogin, { idToken: 'valid', healthDisclaimerAccepted: true });
    expect(accepted.statusCode).toBe(200);
    expect((await User.findOne({ email: 'google-new@example.com' })).authProvider).toBe('google');
  });
  test('googleLogin [Biên] kích hoạt lại tài khoản Google pending đã tồn tại', async () => {
    const user = await createTestUser({ email: 'google-pending@example.com', authProvider: 'google', status: 'pending' });
    mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ email: user.email, email_verified: true, name: user.fullName }) });
    const result = await run(googleLogin, { idToken: 'valid' });
    expect(result.statusCode).toBe(200);
    expect((await User.findById(user.id)).status).toBe('active');
  });
});
