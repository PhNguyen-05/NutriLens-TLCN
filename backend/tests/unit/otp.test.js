const crypto = require('crypto');
const { generateOtp, getOtpExpiry, OTP_EXPIRY_MINUTES } = require('../../src/utils/otp');

describe('otp.js - Sinh mã OTP và thời gian hết hạn', () => {
  // =========================================================================
  // 1. Hàm generateOtp()
  // =========================================================================
  describe('generateOtp', () => {
    test('TC-OTP-001 [Dương] - sinh ra chuỗi gồm đúng 6 chữ số ngẫu nhiên', () => {
      // Arrange & Act
      const otp = generateOtp();

      // Assert
      expect(typeof otp).toBe('string');
      expect(otp).toMatch(/^\d{6}$/);
    });

    test('TC-OTP-002 [Biên] - khi crypto.randomInt trả về 0 thì vẫn đệm đủ 6 số 0 ("000000")', () => {
      // Arrange: Giả lập crypto.randomInt trả về giá trị nhỏ nhất là 0
      const randomSpy = jest.spyOn(crypto, 'randomInt').mockReturnValue(0);

      // Act
      const otp = generateOtp();

      // Assert
      expect(randomSpy).toHaveBeenCalledWith(0, 1000000);
      expect(otp).toBe('000000');
    });

    test('TC-OTP-003 [Biên] - khi crypto.randomInt trả về 999999 thì trả về "999999"', () => {
      // Arrange
      jest.spyOn(crypto, 'randomInt').mockReturnValue(999999);

      // Act
      const otp = generateOtp();

      // Assert
      expect(otp).toBe('999999');
    });

    test('TC-OTP-004 [Âm] - lan truyền lỗi nếu hệ thống crypto.randomInt gặp sự cố', () => {
      // Arrange
      jest.spyOn(crypto, 'randomInt').mockImplementation(() => {
        throw new Error('Entropy source unavailable');
      });

      // Act & Assert
      expect(() => generateOtp()).toThrow('Entropy source unavailable');
    });
  });

  // =========================================================================
  // 2. Hàm getOtpExpiry()
  // =========================================================================
  describe('getOtpExpiry', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    test('TC-OTP-005 [Dương] - trả về thời điểm hết hạn đúng bằng hiện tại + 5 phút', () => {
      // Arrange
      const fixedNow = new Date('2026-06-15T10:00:00.000Z');
      jest.setSystemTime(fixedNow);

      // Act
      const expiry = getOtpExpiry();

      // Assert
      expect(OTP_EXPIRY_MINUTES).toBe(5);
      expect(expiry).toBeInstanceOf(Date);
      expect(expiry).toEqual(new Date('2026-06-15T10:05:00.000Z'));
    });

    test('TC-OTP-006 [Biên] - cộng đúng qua ranh giới chuyển ngày (23:57 -> 00:02 hôm sau)', () => {
      // Arrange
      jest.setSystemTime(new Date('2026-06-15T23:57:00.000Z'));

      // Act
      const expiry = getOtpExpiry();

      // Assert
      expect(expiry).toEqual(new Date('2026-06-16T00:02:00.000Z'));
    });
  });
});