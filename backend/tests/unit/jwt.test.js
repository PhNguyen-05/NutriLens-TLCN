const jwt = require('jsonwebtoken');
const {
  signAccessToken,
  signRefreshToken,
  signResetPasswordToken,
  verifyAccessToken,
  verifyRefreshToken,
  verifyResetPasswordToken,
} = require('../../src/utils/jwt');

describe('jwt.js - Ký và xác thực các loại JWT Token', () => {
  // =========================================================================
  // 1. Các ca Dương: Ký và xác thực đúng loại token
  // =========================================================================
  test('TC-JWT-001 [Dương] - signAccessToken và verifyAccessToken giữ nguyên thông tin payload', () => {
    // Arrange
    const payload = { id: 'user_001', role: 'user' };

    // Act
    const token = signAccessToken(payload);
    const decoded = verifyAccessToken(token);

    // Assert
    expect(typeof token).toBe('string');
    expect(decoded.id).toBe('user_001');
    expect(decoded.role).toBe('user');
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  test('TC-JWT-002 [Dương] - signRefreshToken và verifyRefreshToken hoạt động chính xác', () => {
    // Arrange
    const payload = { id: 'user_002', role: 'admin' };

    // Act
    const token = signRefreshToken(payload);
    const decoded = verifyRefreshToken(token);

    // Assert
    expect(decoded.id).toBe('user_002');
    expect(decoded.role).toBe('admin');
  });

  test('TC-JWT-003 [Dương] - signResetPasswordToken và verifyResetPasswordToken hoạt động chính xác', () => {
    // Arrange
    const payload = { id: 'user_003', purpose: 'reset_password' };

    // Act
    const token = signResetPasswordToken(payload);
    const decoded = verifyResetPasswordToken(token);

    // Assert
    expect(decoded.id).toBe('user_003');
    expect(decoded.purpose).toBe('reset_password');
  });

  // =========================================================================
  // 2. Các ca Biên: Kiểm tra mốc hết hạn và fallback biến môi trường
  // =========================================================================
  describe('Kiểm tra ranh giới thời gian hết hạn (Fake Timers)', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-06-15T10:00:00.000Z'));
    });

    test('TC-JWT-004 [Biên] - Access token còn hiệu lực trước 15 phút (14p59s) và hết hạn đúng tại mốc 15 phút', () => {
      // Arrange
      const token = signAccessToken({ id: 'user_001', role: 'user' });

      // Act & Assert: Tiến tới 14 phút 59 giây -> vẫn hợp lệ
      jest.advanceTimersByTime(15 * 60 * 1000 - 1000);
      expect(verifyAccessToken(token).id).toBe('user_001');

      // Act & Assert: Tiến thêm 1 giây nữa (đủ 15 phút) -> hết hạn
      jest.advanceTimersByTime(1000);
      expect(() => verifyAccessToken(token)).toThrow(jwt.TokenExpiredError);
    });

    test('TC-JWT-005 [Biên] - Reset password token hết hạn đúng sau 10 phút', () => {
      // Arrange
      const token = signResetPasswordToken({ id: 'user_001' });

      // Act: Tiến tới 9 phút 59 giây -> vẫn hợp lệ
      jest.advanceTimersByTime(10 * 60 * 1000 - 1000);
      expect(verifyResetPasswordToken(token).id).toBe('user_001');

      // Act & Assert: Đủ 10 phút -> hết hạn
      jest.advanceTimersByTime(1000);
      expect(() => verifyResetPasswordToken(token)).toThrow(jwt.TokenExpiredError);
    });

    test('TC-JWT-006 [Biên] - Refresh token hết hạn đúng sau 7 ngày', () => {
      // Arrange
      const token = signRefreshToken({ id: 'user_001' });
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

      // Act: Trước 7 ngày 1 giây -> vẫn hợp lệ
      jest.advanceTimersByTime(sevenDaysMs - 1000);
      expect(verifyRefreshToken(token).id).toBe('user_001');

      // Act & Assert: Đủ 7 ngày -> hết hạn
      jest.advanceTimersByTime(1000);
      expect(() => verifyRefreshToken(token)).toThrow(jwt.TokenExpiredError);
    });
  });

  test('TC-JWT-007 [Biên] - khi không đặt JWT_RESET_SECRET và JWT_*_EXPIRES sẽ dùng giá trị mặc định an toàn', () => {
    // Arrange: Lưu lại env hiện tại và xóa các biến tùy chọn để kiểm tra nhánh fallback ||
    const originalEnv = { ...process.env };
    delete process.env.JWT_RESET_SECRET;
    delete process.env.JWT_ACCESS_EXPIRES;
    delete process.env.JWT_REFRESH_EXPIRES;
    delete process.env.JWT_RESET_EXPIRES;
    process.env.JWT_ACCESS_SECRET = 'fallback-access-secret';
    process.env.JWT_REFRESH_SECRET = 'fallback-refresh-secret';

    try {
      jest.isolateModules(() => {
        const isolatedJwt = require('../../src/utils/jwt');

        // Act
        const resetToken = isolatedJwt.signResetPasswordToken({ id: 'user_fallback' });
        const decodedByReset = isolatedJwt.verifyResetPasswordToken(resetToken);
        const decodedByAccess = isolatedJwt.verifyAccessToken(resetToken);

        // Assert: Vì RESET_SECRET fallback về ACCESS_SECRET nên cả hai đều verify được
        expect(decodedByReset.id).toBe('user_fallback');
        expect(decodedByAccess.id).toBe('user_fallback');
      });
    } finally {
      process.env = originalEnv;
    }
  });

  test('TC-JWT-008 [Biên] - đọc thời hạn tùy chỉnh khi đặt JWT_ACCESS_EXPIRES, JWT_REFRESH_EXPIRES, JWT_RESET_EXPIRES', () => {
    // Arrange
    const originalEnv = { ...process.env };
    process.env.JWT_ACCESS_EXPIRES = '30m';
    process.env.JWT_REFRESH_EXPIRES = '14d';
    process.env.JWT_RESET_EXPIRES = '5m';

    try {
      jest.isolateModules(() => {
        const isolatedJwt = require('../../src/utils/jwt');

        // Act
        const accessDecoded = isolatedJwt.verifyAccessToken(isolatedJwt.signAccessToken({ id: 'u1' }));
        const refreshDecoded = isolatedJwt.verifyRefreshToken(isolatedJwt.signRefreshToken({ id: 'u1' }));
        const resetDecoded = isolatedJwt.verifyResetPasswordToken(isolatedJwt.signResetPasswordToken({ id: 'u1' }));

        // Assert: Kiểm tra khoảng thời gian sống (exp - iat) khớp với env đã đặt
        expect(accessDecoded.exp - accessDecoded.iat).toBe(30 * 60);
        expect(refreshDecoded.exp - refreshDecoded.iat).toBe(14 * 24 * 60 * 60);
        expect(resetDecoded.exp - resetDecoded.iat).toBe(5 * 60);
      });
    } finally {
      process.env = originalEnv;
    }
  });

  // =========================================================================
  // 3. Các ca Âm: Sai secret, token giả mạo, token rỗng
  // =========================================================================
  test('TC-JWT-009 [Âm] - không cho phép dùng Refresh Token để xác thực qua verifyAccessToken (và ngược lại)', () => {
    // Arrange
    const accessToken = signAccessToken({ id: 'user_001', role: 'user' });
    const refreshToken = signRefreshToken({ id: 'user_001', role: 'user' });

    // Act & Assert
    expect(() => verifyAccessToken(refreshToken)).toThrow(jwt.JsonWebTokenError);
    expect(() => verifyRefreshToken(accessToken)).toThrow(jwt.JsonWebTokenError);
  });

  test.each([
    ['TC-JWT-010 [Âm]', 'token.khong.hop.le'],
    ['TC-JWT-011 [Âm]', ''],
    ['TC-JWT-012 [Âm]', null],
  ])('%s - cả 3 hàm verify đều ném JsonWebTokenError với token = %p', (testName, badToken) => {
    // Arrange & Act & Assert
    expect(() => verifyAccessToken(badToken)).toThrow(jwt.JsonWebTokenError);
    expect(() => verifyRefreshToken(badToken)).toThrow(jwt.JsonWebTokenError);
    expect(() => verifyResetPasswordToken(badToken)).toThrow(jwt.JsonWebTokenError);
  });
});
