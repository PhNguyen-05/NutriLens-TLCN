const bcrypt = require('bcrypt');
const { hashValue, compareValue } = require('../../src/utils/hash');

describe('hash.js - Mã hóa và đối chiếu mật khẩu/OTP bằng bcrypt', () => {
  // =========================================================================
  // 1. Hàm hashValue(plainText)
  // =========================================================================
  describe('hashValue', () => {
    test('TC-HA-001 [Dương] - tạo chuỗi hash bcrypt hợp lệ với SALT_ROUNDS = 10', async () => {
      // Arrange
      const hashSpy = jest.spyOn(bcrypt, 'hash');
      const plainPassword = 'MatKhauAnToan@2026';

      // Act
      const hashed = await hashValue(plainPassword);

      // Assert
      expect(hashSpy).toHaveBeenCalledWith(plainPassword, 10);
      expect(typeof hashed).toBe('string');
      expect(hashed).not.toBe(plainPassword);
      expect(hashed).toMatch(/^\$2[aby]\$10\$/);
    });

    test('TC-HA-002 [Dương] - cùng một chuỗi đầu vào nhưng mỗi lần hash sinh ra kết quả khác nhau do salt ngẫu nhiên', async () => {
      // Arrange
      const otpCode = '123456';

      // Act
      const hashFirst = await hashValue(otpCode);
      const hashSecond = await hashValue(otpCode);

      // Assert
      expect(hashFirst).not.toBe(hashSecond);
      expect(await compareValue(otpCode, hashFirst)).toBe(true);
      expect(await compareValue(otpCode, hashSecond)).toBe(true);
    });

    test('TC-HA-003 [Âm] - ném lỗi khi truyền đầu vào không hợp lệ (null/undefined)', async () => {
      // Arrange & Act & Assert
      await expect(hashValue(null)).rejects.toThrow();
      await expect(hashValue(undefined)).rejects.toThrow();
    });
  });

  // =========================================================================
  // 2. Hàm compareValue(plainText, hashedValue)
  // =========================================================================
  describe('compareValue', () => {
    test('TC-HA-004 [Dương] - trả về true khi chuỗi gốc khớp với chuỗi đã hash', async () => {
      // Arrange
      const plainText = 'NutriLens#123';
      const hashed = await hashValue(plainText);

      // Act
      const isMatch = await compareValue(plainText, hashed);

      // Assert
      expect(isMatch).toBe(true);
    });

    test('TC-HA-005 [Biên] - trả về true với chuỗi rỗng đã được hash hợp lệ', async () => {
      // Arrange
      const hashedEmpty = await hashValue('');

      // Act
      const isMatch = await compareValue('', hashedEmpty);

      // Assert
      expect(isMatch).toBe(true);
    });

    test('TC-HA-006 [Âm] - trả về false khi chuỗi gốc sai so với chuỗi đã hash', async () => {
      // Arrange
      const hashed = await hashValue('MatKhauDung');

      // Act
      const isMatch = await compareValue('MatKhauSai', hashed);

      // Assert
      expect(isMatch).toBe(false);
    });

    test.each([
      ['TC-HA-007 [Âm]', null],
      ['TC-HA-008 [Âm]', undefined],
      ['TC-HA-009 [Âm]', ''],
    ])('%s - khi hashedValue là %p trả về false ngay mà không gọi bcrypt.compare', async (testName, emptyHash) => {
      // Arrange
      const compareSpy = jest.spyOn(bcrypt, 'compare');

      // Act
      const isMatch = await compareValue('123456', emptyHash);

      // Assert
      expect(isMatch).toBe(false);
      expect(compareSpy).not.toHaveBeenCalled();
    });
  });
});
