const restoreExpiredAdminLock = require('../../src/utils/adminLock');

describe('adminLock.js - Tự động mở khóa tài khoản khi hết hạn khóa bởi Admin', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
  });

  test('TC-AL-001 [Dương] - mở khóa và reset đầy đủ các trường khi adminLockUntil đã quá hạn', async () => {
    // Arrange
    const user = {
      status: 'locked',
      lockReason: 'Vi phạm quy định cộng đồng',
      adminLockUntil: new Date('2026-06-15T11:00:00.000Z'), // Quá hạn 1 giờ
      adminLockDurationDays: 7,
      adminLockNote: 'Khóa 7 ngày',
      loginAttempts: 3,
      lockUntil: new Date('2026-06-15T11:30:00.000Z'),
      save: jest.fn().mockResolvedValue(true),
    };

    // Act
    const restored = await restoreExpiredAdminLock(user);

    // Assert
    expect(restored).toBe(true);
    expect(user.status).toBe('active');
    expect(user.lockReason).toBeNull();
    expect(user.adminLockUntil).toBeNull();
    expect(user.adminLockDurationDays).toBeNull();
    expect(user.adminLockNote).toBeNull();
    expect(user.loginAttempts).toBe(0);
    expect(user.lockUntil).toBeNull();
    expect(user.save).toHaveBeenCalledTimes(1);
  });

  test('TC-AL-002 [Biên] - adminLockUntil bằng đúng thời điểm hiện tại vẫn được mở khóa', async () => {
    // Arrange: Điều kiện giữ khóa là adminLockUntil > new Date(), nên bằng nhau sẽ mở khóa
    const user = {
      status: 'locked',
      lockReason: 'Spam',
      adminLockUntil: new Date('2026-06-15T12:00:00.000Z'),
      adminLockDurationDays: 1,
      adminLockNote: 'Khóa 1 ngày',
      loginAttempts: 0,
      lockUntil: null,
      save: jest.fn().mockResolvedValue(true),
    };

    // Act
    const restored = await restoreExpiredAdminLock(user);

    // Assert
    expect(restored).toBe(true);
    expect(user.status).toBe('active');
    expect(user.save).toHaveBeenCalledTimes(1);
  });

  test('TC-AL-003 [Biên] - adminLockUntil còn 1 mili-giây nữa mới hết hạn thì chưa mở khóa', async () => {
    // Arrange
    const user = {
      status: 'locked',
      lockReason: 'Spam',
      adminLockUntil: new Date('2026-06-15T12:00:00.001Z'),
      save: jest.fn(),
    };

    // Act
    const restored = await restoreExpiredAdminLock(user);

    // Assert
    expect(restored).toBe(false);
    expect(user.status).toBe('locked');
    expect(user.save).not.toHaveBeenCalled();
  });

  test('TC-AL-004 [Âm] - tài khoản đang active (không bị locked) thì không xử lý và trả về false', async () => {
    // Arrange
    const user = {
      status: 'active',
      adminLockUntil: new Date('2026-06-14T00:00:00.000Z'),
      save: jest.fn(),
    };

    // Act
    const restored = await restoreExpiredAdminLock(user);

    // Assert
    expect(restored).toBe(false);
    expect(user.save).not.toHaveBeenCalled();
  });

  test('TC-AL-005 [Âm] - tài khoản bị khóa vĩnh viễn (adminLockUntil = null) thì không tự mở khóa', async () => {
    // Arrange
    const user = {
      status: 'locked',
      adminLockUntil: null,
      save: jest.fn(),
    };

    // Act
    const restored = await restoreExpiredAdminLock(user);

    // Assert
    expect(restored).toBe(false);
    expect(user.status).toBe('locked');
    expect(user.save).not.toHaveBeenCalled();
  });

  test('TC-AL-006 [Âm] - lan truyền lỗi nếu thao tác user.save() thất bại', async () => {
    // Arrange
    const user = {
      status: 'locked',
      adminLockUntil: new Date('2026-06-15T10:00:00.000Z'),
      save: jest.fn().mockRejectedValue(new Error('Database write failed')),
    };

    // Act & Assert
    await expect(restoreExpiredAdminLock(user)).rejects.toThrow('Database write failed');
  });
});
