const {
  isNumberInRange,
  parseRecordedDate,
  getTodayDateString,
  getTodayDate,
  toUtcDateOnly,
  addUtcDays,
  serializeWeightLog,
  computeBaselineLockStatus,
  checkUnrealisticWeightJump,
} = require('../../src/utils/weightBaselineUtils');

describe('weightBaselineUtils.js - Tiện ích mốc cân nặng và múi giờ', () => {
  // =========================================================================
  // 1. Hàm isNumberInRange(value, min, max)
  // =========================================================================
  describe('isNumberInRange', () => {
    test.each([
      ['TC-WB-001 [Dương]', 65.5, 20, 300, true],
      // Biên dưới, biên trên và sát biên
      ['TC-WB-002 [Biên]', 20, 20, 300, true],
      ['TC-WB-003 [Biên]', 300, 20, 300, true],
      ['TC-WB-004 [Biên]', 19.99, 20, 300, false],
      ['TC-WB-005 [Biên]', 300.01, 20, 300, false],
      // Ca Âm: sai kiểu dữ liệu hoặc không hữu hạn
      ['TC-WB-006 [Âm]', '65', 20, 300, false],
      ['TC-WB-007 [Âm]', NaN, 20, 300, false],
      ['TC-WB-008 [Âm]', Infinity, 20, 300, false],
      ['TC-WB-009 [Âm]', null, 20, 300, false],
    ])('%s - kiểm tra (%p, %p, %p) -> %p', (testName, value, min, max, expected) => {
      // Arrange & Act
      const result = isNumberInRange(value, min, max);

      // Assert
      expect(result).toBe(expected);
    });
  });

  // =========================================================================
  // 2. Hàm parseRecordedDate(value)
  // =========================================================================
  describe('parseRecordedDate', () => {
    test('TC-WB-010 [Dương] - chuyển chuỗi YYYY-MM-DD hợp lệ thành Date UTC 00:00:00', () => {
      // Arrange
      const dateString = '2026-05-15';

      // Act
      const parsed = parseRecordedDate(dateString);

      // Assert
      expect(parsed).toEqual(new Date(Date.UTC(2026, 4, 15)));
    });

    test('TC-WB-011 [Biên] - chấp nhận ngày 29/02 của năm nhuận (2024)', () => {
      // Arrange & Act
      const parsed = parseRecordedDate('2024-02-29');

      // Assert
      expect(parsed).toEqual(new Date(Date.UTC(2024, 1, 29)));
    });

    test('TC-WB-012 [Biên] - từ chối ngày 29/02 của năm không nhuận (2026)', () => {
      // Arrange & Act
      const parsed = parseRecordedDate('2026-02-29');

      // Assert
      expect(parsed).toBeNull();
    });

    test('TC-WB-013 [Biên] - từ chối ngày 31 của tháng chỉ có 30 ngày', () => {
      // Arrange & Act
      const parsed = parseRecordedDate('2026-04-31');

      // Assert
      expect(parsed).toBeNull();
    });

    test.each([
      ['TC-WB-014 [Âm]', '15-05-2026'],
      ['TC-WB-015 [Âm]', '2026/05/15'],
      ['TC-WB-016 [Âm]', null],
      ['TC-WB-017 [Âm]', 20260515],
    ])('%s - định dạng %p trả về null', (testName, invalidValue) => {
      // Arrange & Act
      const parsed = parseRecordedDate(invalidValue);

      // Assert
      expect(parsed).toBeNull();
    });
  });

  // =========================================================================
  // 3. Hàm getTodayDateString & getTodayDate
  // =========================================================================
  describe('getTodayDateString & getTodayDate', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    test('TC-WB-018 [Dương] - lấy đúng chuỗi ngày YYYY-MM-DD tại múi giờ mặc định Asia/Ho_Chi_Minh', () => {
      // Arrange: 10:00 UTC = 17:00 cùng ngày tại Việt Nam
      jest.setSystemTime(new Date('2026-06-15T10:00:00.000Z'));

      // Act & Assert
      expect(getTodayDateString()).toBe('2026-06-15');
      expect(getTodayDate()).toEqual(new Date(Date.UTC(2026, 5, 15)));
    });

    test('TC-WB-019 [Biên] - ranh giới chuyển ngày theo múi giờ Việt Nam (18:00 UTC = 01:00 hôm sau tại VN)', () => {
      // Arrange: UTC vẫn là 15/06 nhưng tại Asia/Ho_Chi_Minh (UTC+7) đã sang 16/06
      jest.setSystemTime(new Date('2026-06-15T18:00:00.000Z'));

      // Act
      const todayVn = getTodayDateString();
      const todayUtc = getTodayDateString('UTC');

      // Assert
      expect(todayVn).toBe('2026-06-16');
      expect(todayUtc).toBe('2026-06-15');
    });

    test('TC-WB-020 [Âm] - truyền tên múi giờ không tồn tại sẽ ném lỗi RangeError', () => {
      // Arrange & Act & Assert
      expect(() => getTodayDateString('Invalid/Timezone')).toThrow(RangeError);
    });
  });

  // =========================================================================
  // 4. Hàm toUtcDateOnly & addUtcDays
  // =========================================================================
  describe('toUtcDateOnly & addUtcDays', () => {
    test('TC-WB-021 [Dương] - toUtcDateOnly cắt bỏ phần giờ phút giây và giữ nguyên ngày UTC', () => {
      // Arrange & Act
      const result = toUtcDateOnly('2026-06-15T23:59:59.999Z');

      // Assert
      expect(result).toEqual(new Date(Date.UTC(2026, 5, 15)));
    });

    test('TC-WB-022 [Dương] - addUtcDays cộng ngày qua ranh giới tháng chính xác', () => {
      // Arrange
      const startDate = new Date(Date.UTC(2026, 0, 30)); // 30/01/2026

      // Act
      const nextDate = addUtcDays(startDate, 3);

      // Assert
      expect(nextDate).toEqual(new Date(Date.UTC(2026, 1, 2))); // 02/02/2026
    });

    test('TC-WB-023 [Biên] - addUtcDays hỗ trợ trừ ngày (số âm) lùi về tháng trước', () => {
      // Arrange
      const startDate = new Date(Date.UTC(2026, 2, 1)); // 01/03/2026

      // Act
      const prevDate = addUtcDays(startDate, -1);

      // Assert
      expect(prevDate).toEqual(new Date(Date.UTC(2026, 1, 28))); // 28/02/2026
    });

    test.each([
      ['TC-WB-024 [Âm]', null],
      ['TC-WB-025 [Âm]', 'chuoi-ngay-sai'],
    ])('%s - toUtcDateOnly với %p trả về null', (testName, badInput) => {
      // Arrange & Act & Assert
      expect(toUtcDateOnly(badInput)).toBeNull();
    });
  });

  // =========================================================================
  // 5. Hàm serializeWeightLog(log)
  // =========================================================================
  describe('serializeWeightLog', () => {
    test('TC-WB-026 [Dương] - serialize đầy đủ bản ghi cân nặng có sẵn editHistory', () => {
      // Arrange
      const mockLog = {
        _id: 'log_001',
        weightKg: 64.5,
        recordedDate: new Date('2026-06-15T00:00:00.000Z'),
        loggedAt: '2026-06-15T08:30:00.000Z',
        updateCount: 2,
        editHistory: [
          { weightKg: 65.0, loggedAt: '2026-06-15T07:00:00.000Z' },
          { weightKg: 64.5, loggedAt: '2026-06-15T08:30:00.000Z' },
        ],
        createdAt: '2026-06-15T07:00:00.000Z',
        updatedAt: '2026-06-15T08:30:00.000Z',
      };

      // Act
      const serialized = serializeWeightLog(mockLog);

      // Assert
      expect(serialized.id).toBe('log_001');
      expect(serialized.weightKg).toBe(64.5);
      expect(serialized.recordedDate).toBe('2026-06-15');
      expect(serialized.updateCount).toBe(2);
      expect(serialized.timeStr).toMatch(/^\d{2}:\d{2}:\d{2}$/);
      expect(serialized.editHistory).toHaveLength(2);
      expect(serialized.editHistory[0].version).toBe(1);
      expect(serialized.editHistory[1].version).toBe(2);
    });

    test('TC-WB-027 [Dương] - tự tạo editHistory mặc định 1 phần tử khi log chưa có editHistory', () => {
      // Arrange
      const mockLog = {
        _id: 'log_002',
        weightKg: 70,
        recordedDate: '2026-06-15',
        createdAt: '2026-06-15T01:00:00.000Z',
      };

      // Act
      const serialized = serializeWeightLog(mockLog);

      // Assert
      expect(serialized.updateCount).toBe(0);
      expect(serialized.editHistory).toEqual([
        {
          version: 1,
          weightKg: 70,
          loggedAt: '2026-06-15T01:00:00.000Z',
          timeStr: expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/),
        },
      ]);
    });

    test('TC-WB-028 [Âm] - truyền log là null trả về null', () => {
      // Arrange & Act & Assert
      expect(serializeWeightLog(null)).toBeNull();
    });
  });

  // =========================================================================
  // 6. Hàm computeBaselineLockStatus(profile, latestWeightLog)
  // =========================================================================
  describe('computeBaselineLockStatus', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      // Cố định thời điểm hiện tại: 2026-06-15 12:00 UTC (tức 19:00 ngày 15/06 giờ VN)
      jest.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
    });

    test('TC-WB-029 [Dương] - trong 24h ân hạn (grace period) người dùng được phép sửa mốc cân nặng', () => {
      // Arrange: vừa cập nhật cách đây 12 giờ
      const profile = {
        currentWeightKg: 65,
        currentWeightRecordedDate: '2026-06-15',
        baselineWeightUpdatedAt: '2026-06-15T00:00:00.000Z',
      };

      // Act
      const status = computeBaselineLockStatus(profile);

      // Assert
      expect(status.isSet).toBe(true);
      expect(status.inGracePeriod).toBe(true);
      expect(status.hoursRemainingInGrace).toBe(12);
      expect(status.isLocked).toBe(false);
    });

    test('TC-WB-030 [Biên] - đúng mốc 24 giờ kể từ lúc cập nhật vẫn nằm trong grace period', () => {
      // Arrange: cách đây đúng 24 giờ (14/06 12:00 UTC -> 15/06 12:00 UTC)
      const profile = {
        currentWeightKg: 65,
        currentWeightRecordedDate: '2026-06-14',
        baselineWeightUpdatedAt: '2026-06-14T12:00:00.000Z',
      };

      // Act
      const status = computeBaselineLockStatus(profile);

      // Assert
      expect(status.inGracePeriod).toBe(true);
      expect(status.hoursRemainingInGrace).toBe(0);
      expect(status.isLocked).toBe(false);
    });

    test('TC-WB-031 [Biên] - qua 24 giờ và chưa đủ 14 ngày thì mốc cân nặng bị khóa', () => {
      // Arrange: đã qua 25 giờ kể từ lúc cập nhật, mới qua 1 ngày
      const profile = {
        currentWeightKg: 65,
        currentWeightRecordedDate: '2026-06-14',
        baselineWeightUpdatedAt: '2026-06-14T11:00:00.000Z',
      };

      // Act
      const status = computeBaselineLockStatus(profile);

      // Assert
      expect(status.inGracePeriod).toBe(false);
      expect(status.isLocked).toBe(true);
      expect(status.daysElapsed).toBe(1);
      expect(status.daysRemaining).toBe(13);
      expect(status.canReviewMilestone).toBe(false);
      expect(status.unlockDate).toBe('2026-06-28');
    });

    test('TC-WB-032 [Biên] - đủ đúng 14 ngày thì mở khóa để đánh giá cột mốc (canReviewMilestone = true)', () => {
      // Arrange: mốc đặt từ 2026-06-01 đến 2026-06-15 là đúng 14 ngày
      const profile = {
        currentWeightKg: 65,
        currentWeightRecordedDate: '2026-06-01',
        baselineWeightUpdatedAt: '2026-06-01T00:00:00.000Z',
      };

      // Act
      const status = computeBaselineLockStatus(profile);

      // Assert
      expect(status.daysElapsed).toBe(14);
      expect(status.daysRemaining).toBe(0);
      expect(status.canReviewMilestone).toBe(true);
      expect(status.isLocked).toBe(false);
    });

    test('TC-WB-033 [Âm] - profile null hoặc chưa có currentWeightKg trả về isSet = false', () => {
      // Arrange & Act
      const resultNull = computeBaselineLockStatus(null);
      const resultEmpty = computeBaselineLockStatus({ currentWeightKg: null });

      // Assert
      expect(resultNull.isSet).toBe(false);
      expect(resultNull.isLocked).toBe(false);
      expect(resultEmpty.isSet).toBe(false);
    });
  });

  // =========================================================================
  // 7. Hàm checkUnrealisticWeightJump(newWeight, targetDate, neighborLog)
  // =========================================================================
  describe('checkUnrealisticWeightJump', () => {
    const targetDate = new Date('2026-06-15T00:00:00.000Z');

    test('TC-WB-034 [Dương] - biến động cân nặng bình thường (0.5 kg trong 1 ngày) trả về null', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-14T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(64.5, targetDate, neighborLog);

      // Assert
      expect(warning).toBeNull();
    });

    test('TC-WB-035 [Biên] - trong 1 ngày biến động đúng 5.0 kg vẫn cho phép (trả về null)', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-14T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(60, targetDate, neighborLog);

      // Assert
      expect(warning).toBeNull();
    });

    test('TC-WB-036 [Âm] - trong 1 ngày biến động 5.1 kg (> 5 kg) bị chặn cứng', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-14T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(59.9, targetDate, neighborLog);

      // Assert
      expect(warning).toContain('vòng 1 ngày');
      expect(warning).toContain('5 kg');
    });

    test('TC-WB-037 [Biên] - trong 3 ngày biến động đúng 8.0 kg vẫn cho phép (trả về null)', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-12T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(73, targetDate, neighborLog);

      // Assert
      expect(warning).toBeNull();
    });

    test('TC-WB-038 [Âm] - trong 3 ngày biến động 8.5 kg (> 8 kg) bị chặn cứng', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-12T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(73.5, targetDate, neighborLog);

      // Assert
      expect(warning).toContain('vòng 3 ngày');
      expect(warning).toContain('8 kg');
    });

    test('TC-WB-039 [Biên] - trong 7 ngày biến động đúng 12.0 kg vẫn cho phép (trả về null)', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-08T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(77, targetDate, neighborLog);

      // Assert
      expect(warning).toBeNull();
    });

    test('TC-WB-040 [Âm] - trong 7 ngày biến động 12.5 kg (> 12 kg) bị chặn cứng', () => {
      // Arrange
      const neighborLog = { recordedDate: '2026-06-08T00:00:00.000Z', weightKg: 65 };

      // Act
      const warning = checkUnrealisticWeightJump(77.5, targetDate, neighborLog);

      // Assert
      expect(warning).toContain('vòng 7 ngày');
      expect(warning).toContain('12 kg');
    });

    test('TC-WB-041 [Âm] - thiếu neighborLog hoặc thiếu recordedDate trả về null', () => {
      // Arrange & Act & Assert
      expect(checkUnrealisticWeightJump(80, targetDate, null)).toBeNull();
      expect(checkUnrealisticWeightJump(80, targetDate, { weightKg: 60 })).toBeNull();
    });
  });
});