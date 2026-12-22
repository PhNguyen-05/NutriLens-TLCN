const { buildUserResponse } = require('../../src/utils/userUtils');

describe('userUtils.js - Chuẩn hóa dữ liệu người dùng trả về API', () => {
  describe('buildUserResponse', () => {
    test('TC-UU-001 [Dương] - chuyển đổi đầy đủ thông tin từ đối tượng user sang DTO trả về client', () => {
      // Arrange
      const dateOfBirth = new Date('2000-05-15T00:00:00.000Z');
      const user = {
        _id: '6650a1b2c3d4e5f600000001',
        fullName: 'Nguyễn Văn A',
        email: 'nguyenvana@example.com',
        phone: '0901234567',
        dateOfBirth,
        gender: 'male',
        avatarUrl: 'https://cdn.example.com/avatar.jpg',
        role: 'user',
        passwordHash: 'secret-hash-should-not-leak',
      };

      // Act
      const response = buildUserResponse(user);

      // Assert
      expect(response).toEqual({
        id: '6650a1b2c3d4e5f600000001',
        fullName: 'Nguyễn Văn A',
        email: 'nguyenvana@example.com',
        phone: '0901234567',
        dateOfBirth,
        gender: 'male',
        avatarUrl: 'https://cdn.example.com/avatar.jpg',
        role: 'user',
      });
      // Đảm bảo không rò rỉ trường nhạy cảm như passwordHash
      expect(response).not.toHaveProperty('passwordHash');
    });

    test('TC-UU-002 [Biên] - khi user thiếu phone và avatarUrl thì gán mặc định chuỗi rỗng và null', () => {
      // Arrange
      const user = {
        _id: '6650a1b2c3d4e5f600000002',
        fullName: 'Trần Thị B',
        email: 'tranthib@example.com',
        phone: undefined,
        dateOfBirth: null,
        gender: 'female',
        avatarUrl: '',
        role: 'admin',
      };

      // Act
      const response = buildUserResponse(user);

      // Assert
      expect(response.phone).toBe('');
      expect(response.avatarUrl).toBeNull();
    });

    test.each([
      ['TC-UU-003 [Âm]', null],
      ['TC-UU-004 [Âm]', undefined],
    ])('%s - truyền user là %p trả về null', (testName, invalidUser) => {
      // Arrange & Act
      const response = buildUserResponse(invalidUser);

      // Assert
      expect(response).toBeNull();
    });
  });
});
