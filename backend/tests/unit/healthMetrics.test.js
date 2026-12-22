const {
  calculateHealthMetrics,
  getBmiCategory,
  calcSafeCalorieTarget,
  CALORIE_FLOOR,
  getAge,
  getGoalRisk,
  getSystemAdvice,
} = require('../../src/utils/healthMetrics');

describe('healthMetrics.js - Các hàm tính toán chỉ số sức khỏe', () => {
  // =========================================================================
  // 1. Hàm getBmiCategory(bmi)
  // =========================================================================
  describe('getBmiCategory', () => {
    test.each([
      ['TC-HM-001 [Dương]', 17.0, 'Thiếu cân'],
      ['TC-HM-002 [Dương]', 20.5, 'Bình thường'],
      ['TC-HM-003 [Dương]', 24.0, 'Thừa cân'],
      ['TC-HM-004 [Dương]', 28.0, 'Béo phì'],
      // Các ca Biên ngay tại ngưỡng chuyển phân loại chuẩn châu Á (18.5, 23, 25)
      ['TC-HM-005 [Biên]', 18.4, 'Thiếu cân'],
      ['TC-HM-006 [Biên]', 18.5, 'Bình thường'],
      ['TC-HM-007 [Biên]', 22.9, 'Bình thường'],
      ['TC-HM-008 [Biên]', 23.0, 'Thừa cân'],
      ['TC-HM-009 [Biên]', 25.0, 'Béo phì'],
      // Các ca Âm với dữ liệu không hợp lệ
      ['TC-HM-010 [Âm]', 0, null],
      ['TC-HM-011 [Âm]', -18.5, null],
      ['TC-HM-012 [Âm]', 'khong-phai-so', null],
      ['TC-HM-013 [Âm]', null, null],
    ])('%s - với BMI = %p phải trả về %p', (testName, inputBmi, expectedCategory) => {
      // Arrange: Đã truyền inputBmi từ test.each

      // Act
      const result = getBmiCategory(inputBmi);

      // Assert
      expect(result).toBe(expectedCategory);
    });
  });

  // =========================================================================
  // 2. Hàm getAge(dateOfBirth, now)
  // =========================================================================
  describe('getAge', () => {
    const fixedNow = new Date('2026-06-15T00:00:00.000Z');

    test('TC-HM-014 [Dương] - tính đúng tuổi khi đã qua ngày sinh nhật trong năm', () => {
      // Arrange
      const dateOfBirth = '2000-01-10';

      // Act
      const age = getAge(dateOfBirth, fixedNow);

      // Assert
      expect(age).toBe(26);
    });

    test('TC-HM-015 [Dương] - hỗ trợ đầu vào là đối tượng Date hợp lệ', () => {
      // Arrange
      const dateOfBirth = new Date('1995-03-20T00:00:00.000Z');

      // Act
      const age = getAge(dateOfBirth, fixedNow);

      // Assert
      expect(age).toBe(31);
    });

    test('TC-HM-016 [Biên] - chưa tới ngày sinh nhật (trước đúng 1 ngày) thì tuổi giảm 1', () => {
      // Arrange
      const dateOfBirth = '2000-06-16';

      // Act
      const age = getAge(dateOfBirth, fixedNow);

      // Assert
      expect(age).toBe(25);
    });

    test('TC-HM-017 [Biên] - đúng vào ngày sinh nhật thì tuổi tăng lên đủ năm', () => {
      // Arrange
      const dateOfBirth = '2000-06-15';

      // Act
      const age = getAge(dateOfBirth, fixedNow);

      // Assert
      expect(age).toBe(26);
    });

    test('TC-HM-018 [Biên] - trẻ sơ sinh sinh đúng ngày hiện tại có tuổi bằng 0', () => {
      // Arrange
      const dateOfBirth = '2026-06-15';

      // Act
      const age = getAge(dateOfBirth, fixedNow);

      // Assert
      expect(age).toBe(0);
    });

    test('TC-HM-019 [Biên] - sinh nhật tháng trước trong cùng năm', () => {
      // Arrange
      const dateOfBirth = '2000-05-30';

      // Act
      const age = getAge(dateOfBirth, fixedNow);

      // Assert
      expect(age).toBe(26);
    });

    test.each([
      ['TC-HM-020 [Âm]', null],
      ['TC-HM-021 [Âm]', ''],
      ['TC-HM-022 [Âm]', 'ngay-khong-hop-le'],
      ['TC-HM-023 [Âm]', '2030-01-01'], // Ngày sinh ở tương lai -> age < 0 -> null
    ])('%s - ngày sinh %p trả về null', (testName, invalidDob) => {
      // Arrange & Act
      const age = getAge(invalidDob, fixedNow);

      // Assert
      expect(age).toBeNull();
    });
  });

  // =========================================================================
  // 3. Hàm calculateHealthMetrics(params)
  // =========================================================================
  describe('calculateHealthMetrics', () => {
    beforeEach(() => {
      // Đóng băng thời gian để hàm getAge() bên trong calculateHealthMetrics cho kết quả cố định
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-06-15T00:00:00.000Z'));
    });

    test('TC-HM-024 [Dương] - tính đúng BMI, BMR và TDEE cho người dùng Nam', () => {
      // Arrange
      const input = {
        heightCm: 170,
        weightKg: 65,
        dateOfBirth: '2000-01-01', // 26 tuổi
        gender: 'male',
        activityLevel: 'moderate', // hệ số 1.55
      };

      // Act
      const result = calculateHealthMetrics(input);

      // Assert
      // BMI = 65 / (1.7^2) = 22.5
      // BMR = round(10*65 + 6.25*170 - 5*26 + 5) = round(1587.5) = 1588
      // TDEE = round(1588 * 1.55) = round(2461.4) = 2461
      expect(result).toEqual({
        bmi: 22.5,
        bmiCategory: 'Bình thường',
        bmr: 1588,
        tdee: 2461,
      });
    });

    test('TC-HM-025 [Dương] - tính đúng BMI, BMR và TDEE cho người dùng Nữ', () => {
      // Arrange
      const input = {
        heightCm: 160,
        weightKg: 50,
        dateOfBirth: '2000-01-01', // 26 tuổi
        gender: 'female',
        activityLevel: 'light', // hệ số 1.375
      };

      // Act
      const result = calculateHealthMetrics(input);

      // Assert
      // BMI = 50 / (1.6^2) = 19.5
      // BMR = round(10*50 + 6.25*160 - 5*26 - 161) = 1209
      // TDEE = round(1209 * 1.375) = round(1662.375) = 1662
      expect(result).toEqual({
        bmi: 19.5,
        bmiCategory: 'Bình thường',
        bmr: 1209,
        tdee: 1662,
      });
    });

    test('TC-HM-026 [Dương] - nhận dữ liệu chiều cao/cân nặng dạng chuỗi số hợp lệ', () => {
      // Arrange
      const input = {
        heightCm: '170',
        weightKg: '65',
        dateOfBirth: '2000-01-01',
        gender: 'male',
        activityLevel: 'sedentary', // hệ số 1.2
      };

      // Act
      const result = calculateHealthMetrics(input);

      // Assert
      expect(result.bmi).toBe(22.5);
      expect(result.bmr).toBe(1588);
      expect(result.tdee).toBe(Math.round(1588 * 1.2));
    });

    test('TC-HM-027 [Biên] - thiếu ngày sinh hoặc giới tính không hợp lệ vẫn trả BMI nhưng BMR/TDEE là null', () => {
      // Arrange
      const input = {
        heightCm: 170,
        weightKg: 65,
        dateOfBirth: null,
        gender: 'other',
        activityLevel: 'moderate',
      };

      // Act
      const result = calculateHealthMetrics(input);

      // Assert
      expect(result).toEqual({
        bmi: 22.5,
        bmiCategory: 'Bình thường',
        bmr: null,
        tdee: null,
      });
    });

    test('TC-HM-028 [Biên] - activityLevel không nằm trong danh sách hỗ trợ thì trả tdee là null', () => {
      // Arrange
      const input = {
        heightCm: 170,
        weightKg: 65,
        dateOfBirth: '2000-01-01',
        gender: 'male',
        activityLevel: 'super_athlete',
      };

      // Act
      const result = calculateHealthMetrics(input);

      // Assert
      expect(result).toEqual({
        bmi: 22.5,
        bmiCategory: 'Bình thường',
        bmr: 1588,
        tdee: null,
      });
    });

    test.each([
      ['TC-HM-029 [Âm]', { heightCm: 0, weightKg: 65, dateOfBirth: '2000-01-01', gender: 'male', activityLevel: 'moderate' }],
      ['TC-HM-030 [Âm]', { heightCm: 170, weightKg: -5, dateOfBirth: '2000-01-01', gender: 'male', activityLevel: 'moderate' }],
      ['TC-HM-031 [Âm]', { heightCm: 'abc', weightKg: 65, dateOfBirth: '2000-01-01', gender: 'male', activityLevel: 'moderate' }],
      ['TC-HM-032 [Âm]', { heightCm: 170, weightKg: Infinity, dateOfBirth: '2000-01-01', gender: 'male', activityLevel: 'moderate' }],
    ])('%s - chiều cao hoặc cân nặng không hợp lệ trả về toàn bộ null', (testName, invalidInput) => {
      // Arrange & Act
      const result = calculateHealthMetrics(invalidInput);

      // Assert
      expect(result).toEqual({
        bmi: null,
        bmiCategory: null,
        bmr: null,
        tdee: null,
      });
    });
  });

  // =========================================================================
  // 4. Hàm calcSafeCalorieTarget(metrics, goal, gender)
  // =========================================================================
  describe('calcSafeCalorieTarget', () => {
    test('TC-HM-033 [Dương] - mục tiêu giảm cân giới hạn mức thâm hụt tối đa 500 kcal/ngày', () => {
      // Arrange: 20% của 2600 là 520 -> bị chặn xuống còn 500 -> 2600 - 500 = 2100
      const metrics = { bmr: 1600, tdee: 2600 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'lose_weight', 'male');

      // Assert
      expect(target).toBe(2100);
    });

    test('TC-HM-034 [Dương] - mục tiêu giảm cân thâm hụt 20% TDEE khi mức 20% nhỏ hơn 500 kcal', () => {
      // Arrange: 20% của 2000 là 400 -> 2000 - 400 = 1600 (lớn hơn BMR 1550 và sàn Nam 1500)
      const metrics = { bmr: 1550, tdee: 2000 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'lose_weight', 'male');

      // Assert
      expect(target).toBe(1600);
    });

    test('TC-HM-035 [Dương] - mục tiêu tăng cân cộng thêm 350 kcal vào TDEE', () => {
      // Arrange
      const metrics = { bmr: 1500, tdee: 2000 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'gain_weight', 'male');

      // Assert
      expect(target).toBe(2350);
    });

    test('TC-HM-036 [Dương] - mục tiêu duy trì cân nặng giữ nguyên và làm tròn TDEE', () => {
      // Arrange
      const metrics = { bmr: 1400, tdee: 1999.6 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'maintain_weight', 'female');

      // Assert
      expect(target).toBe(2000);
    });

    test('TC-HM-037 [Biên] - giảm cân không được thấp hơn chỉ số BMR', () => {
      // Arrange: 1800 - 360 = 1440 < BMR (1580) -> phải lấy BMR là 1580
      const metrics = { bmr: 1580, tdee: 1800 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'lose_weight', 'male');

      // Assert
      expect(target).toBe(1580);
    });

    test('TC-HM-038 [Biên] - giảm cân không được thấp hơn sàn an toàn của Nữ (1200 kcal)', () => {
      // Arrange: 1300 - 260 = 1040 < BMR (1150) < FLOOR_FEMALE (1200) -> lấy 1200
      const metrics = { bmr: 1150, tdee: 1300 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'lose_weight', 'female');

      // Assert
      expect(target).toBe(CALORIE_FLOOR.female);
    });

    test('TC-HM-039 [Biên] - giảm cân không được thấp hơn sàn an toàn của Nam (1500 kcal)', () => {
      // Arrange: 1600 - 320 = 1280 < BMR (1400) < FLOOR_MALE (1500) -> lấy 1500
      const metrics = { bmr: 1400, tdee: 1600 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'lose_weight', 'male');

      // Assert
      expect(target).toBe(CALORIE_FLOOR.male);
    });

    test('TC-HM-040 [Biên] - giới tính không xác định dùng mức sàn mặc định 1200 kcal', () => {
      // Arrange
      const metrics = { bmr: 1100, tdee: 1250 };

      // Act
      const target = calcSafeCalorieTarget(metrics, 'lose_weight', 'unknown');

      // Assert
      expect(target).toBe(1200);
    });

    test.each([
      ['TC-HM-041 [Âm]', null],
      ['TC-HM-042 [Âm]', 'not-an-object'],
      ['TC-HM-043 [Âm]', { bmr: 0, tdee: 2000 }],
      ['TC-HM-044 [Âm]', { bmr: 1500, tdee: -100 }],
    ])('%s - metrics không hợp lệ (%p) trả về null', (testName, invalidMetrics) => {
      // Arrange & Act
      const target = calcSafeCalorieTarget(invalidMetrics, 'lose_weight', 'male');

      // Assert
      expect(target).toBeNull();
    });
  });

  // =========================================================================
  // 5. Hàm getGoalRisk(bmi, targetWeightKg, currentWeightKg, heightCm, specialConditions)
  // =========================================================================
  describe('getGoalRisk', () => {
    test('TC-HM-045 [Dương] - mục tiêu giảm cân về vùng BMI bình thường là an toàn (safe)', () => {
      // Arrange: 62kg / (1.7^2) = 21.5 (Bình thường)
      // Act
      const risk = getGoalRisk(23.5, 62, 68, 170, []);

      // Assert
      expect(risk).toBe('safe');
    });

    test('TC-HM-046 [Dương] - mục tiêu giữ nguyên cân nặng khi có bệnh lý nền vẫn an toàn (safe)', () => {
      // Arrange & Act
      const risk = getGoalRisk(22, 60, 60, 170, ['diabetes']);

      // Assert
      expect(risk).toBe('safe');
    });

    test('TC-HM-047 [Biên] - có tình trạng sức khỏe đặc biệt mà muốn thay đổi cân nặng bị cảnh báo danger', () => {
      // Arrange & Act
      const risk = getGoalRisk(22, 58, 60, 170, ['heart_disease']);

      // Assert
      expect(risk).toBe('danger');
    });

    test('TC-HM-048 [Biên] - giảm cân khiến BMI mục tiêu rơi xuống dưới 18.5 bị cảnh báo danger', () => {
      // Arrange: 53kg / (1.7^2) = 18.3 < 18.5
      // Act
      const risk = getGoalRisk(20.1, 53, 58, 170, []);

      // Assert
      expect(risk).toBe('danger');
    });

    test('TC-HM-049 [Biên] - tăng cân khiến BMI mục tiêu đạt từ 25 trở lên bị cảnh báo danger', () => {
      // Arrange: 73kg / (1.7^2) = 25.3 >= 25
      // Act
      const risk = getGoalRisk(24.2, 73, 70, 170, []);

      // Assert
      expect(risk).toBe('danger');
    });

    test('TC-HM-050 [Biên] - đang thiếu cân (BMI < 18.5) nhưng vẫn đặt mục tiêu giảm cân bị cảnh báo danger', () => {
      // Arrange & Act
      const risk = getGoalRisk(18.0, 50, 52, 170, []);

      // Assert
      expect(risk).toBe('danger');
    });

    test.each([
      ['TC-HM-051 [Âm]', 22, null, 65, 170],
      ['TC-HM-052 [Âm]', 22, 60, null, 170],
      ['TC-HM-053 [Âm]', 22, 60, 65, 0],
    ])('%s - thiếu thông số cân nặng hoặc chiều cao mặc định trả về safe', (testName, bmi, targetW, currW, height) => {
      // Arrange & Act
      const risk = getGoalRisk(bmi, targetW, currW, height, []);

      // Assert
      expect(risk).toBe('safe');
    });
  });

  // =========================================================================
  // 6. Hàm getSystemAdvice(bmi, specialConditions)
  // =========================================================================
  describe('getSystemAdvice', () => {
    test('TC-HM-054 [Dương] - BMI thiếu cân trả về khuyến nghị tăng cân hoặc duy trì', () => {
      // Arrange & Act
      const advice = getSystemAdvice(17.5, []);

      // Assert
      expect(advice).toContain('thiếu cân');
    });

    test('TC-HM-055 [Dương] - BMI thừa cân/béo phì trả về khuyến nghị giảm cân từ từ', () => {
      // Arrange & Act
      const advice = getSystemAdvice(27.0, []);

      // Assert
      expect(advice).toContain('thừa cân/béo phì');
    });

    test('TC-HM-056 [Dương] - BMI bình thường nhưng có tình trạng sức khỏe đặc biệt trả về lời khuyên tham vấn bác sĩ', () => {
      // Arrange & Act
      const advice = getSystemAdvice(21.0, ['pregnancy']);

      // Assert
      expect(advice).toContain('tình trạng sức khỏe đặc biệt');
    });

    test('TC-HM-057 [Biên] - BMI đúng ngưỡng 18.5 và không có bệnh lý trả về null', () => {
      // Arrange & Act
      const advice = getSystemAdvice(18.5, []);

      // Assert
      expect(advice).toBeNull();
    });

    test('TC-HM-058 [Biên] - BMI sát ngưỡng trên 24.9 và không có bệnh lý trả về null', () => {
      // Arrange & Act
      const advice = getSystemAdvice(24.9, []);

      // Assert
      expect(advice).toBeNull();
    });

    test('TC-HM-059 [Biên] - BMI chạm ngưỡng 25.0 trả về khuyến nghị giảm cân', () => {
      // Arrange & Act
      const advice = getSystemAdvice(25.0, []);

      // Assert
      expect(advice).toContain('thừa cân/béo phì');
    });

    test('TC-HM-060 [Âm] - BMI bình thường và specialConditions là null không gây lỗi, trả về null', () => {
      // Arrange & Act
      const advice = getSystemAdvice(22.0, null);

      // Assert
      expect(advice).toBeNull();
    });

    test('TC-HM-061 [Âm] - BMI bình thường và không truyền specialConditions trả về null', () => {
      // Arrange & Act
      const advice = getSystemAdvice(22.0);

      // Assert
      expect(advice).toBeNull();
    });
  });
});