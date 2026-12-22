const { validateCaloriesAndMacros } = require('../../src/utils/calorieValidator');

describe('calorieValidator.js - Kiểm tra tương quan Calo và Macro (Atwater)', () => {
  test('TC-CV-001 [Dương] - chấp nhận món ăn khi Calo khớp với công thức 4P + 4C + 9F', () => {
    // Arrange: theoKcal = 30*4 + 40*4 + 13*9 = 120 + 160 + 117 = 397 kcal
    const payload = { calories: 400, protein: 30, carbs: 40, fat: 13 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 397,
      discrepancyPercent: 1,
    });
  });

  test('TC-CV-002 [Dương] - cho phép bỏ qua sai lệch khi Admin bật allowDiscrepancy = true (Macro = 0)', () => {
    // Arrange
    const payload = {
      calories: 500,
      protein: 0,
      carbs: 0,
      fat: 0,
      allowDiscrepancy: true,
    };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result.valid).toBe(true);
    expect(result.theoKcal).toBe(0);
  });

  test('TC-CV-013 [Dương] - cho phép bỏ qua sai lệch khi Admin bật allowDiscrepancy = true với món có Macro > 30 kcal nhưng Calo <= 5 kcal', () => {
    // Arrange: theoKcal = 20*4 = 80 > 30, calories = 0 <= 5 -> đi qua nhánh dòng 54 và dòng 72
    const payload = {
      calories: 0,
      protein: 20,
      carbs: 0,
      fat: 0,
      allowDiscrepancy: true,
    };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 80,
      discrepancyPercent: 100,
    });
  });

  test('TC-CV-014 [Dương] - cho phép bỏ qua sai lệch vượt 30% giữa Calo và Macro khi allowDiscrepancy = true', () => {
    // Arrange: theoKcal = 200 kcal, calories = 100 => chênh lệch 50% (> 30%) và 100 kcal (> 30 kcal)
    const payload = {
      calories: 100,
      protein: 25,
      carbs: 25,
      fat: 0,
      allowDiscrepancy: true,
    };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 200,
      discrepancyPercent: 50,
    });
  });

  test('TC-CV-003 [Dương] - hỗ trợ đầu vào dạng chuỗi số từ request body', () => {
    // Arrange: theoKcal = 10*4 + 20*4 + 5*9 = 165 kcal
    const payload = { calories: '165', protein: '10', carbs: '20', fat: '5' };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 165,
      discrepancyPercent: 0,
    });
  });

  test('TC-CV-004 [Biên] - đồ uống không calo (calories <= 5 và theoKcal <= 5) luôn hợp lệ', () => {
    // Arrange: theoKcal = 0*4 + 1*4 + 0*9 = 4 <= 5
    const payload = { calories: 5, protein: 0, carbs: 1, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 4,
      discrepancyPercent: 0,
    });
  });

  test('TC-CV-005 [Biên] - sai lệch đúng bằng ngưỡng 30% (discrepancyRatio = 0.30) vẫn hợp lệ', () => {
    // Arrange: theoKcal = 25*4 + 25*4 = 200 kcal.
    // calories = 140 => diff = 60, base = 200 => ratio = 60 / 200 = 0.30 (không vượt > 0.30)
    const payload = { calories: 140, protein: 25, carbs: 25, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 200,
      discrepancyPercent: 30,
    });
  });

  test('TC-CV-006 [Biên] - sai lệch vượt 30% (ratio = 0.305 > 0.30) và chênh lệch > 30 kcal thì bị từ chối', () => {
    // Arrange: theoKcal = 200 kcal, calories = 139 => diff = 61 > 30, ratio = 61/200 = 0.305 > 0.30
    const payload = { calories: 139, protein: 25, carbs: 25, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result.valid).toBe(false);
    expect(result.theoKcal).toBe(200);
    expect(result.discrepancyPercent).toBe(31);
    expect(result.message).toContain('chênh lệch 31%');
  });

  test('TC-CV-007 [Biên] - sai lệch tỷ lệ > 30% nhưng chênh lệch tuyệt đối đúng bằng 30 kcal vẫn hợp lệ', () => {
    // Arrange: theoKcal = 10*4 + 5*4 = 60 kcal, calories = 30 => diff = 30 (không > minDiffKcal = 30)
    const payload = { calories: 30, protein: 10, carbs: 5, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 60,
      discrepancyPercent: 50,
    });
  });

  test('TC-CV-008 [Biên] - Calo đúng bằng ngưỡng 30 kcal và Macro = 0 không kích hoạt lỗi thiếu Macro', () => {
    // Arrange: Điều kiện báo lỗi là cal > 30, nên cal = 30 rơi vào nhánh hợp lệ
    const payload = { calories: 30, protein: 0, carbs: 0, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result).toEqual({
      valid: true,
      theoKcal: 0,
      discrepancyPercent: 0,
    });
  });

  test('TC-CV-009 [Âm] - từ chối khi Calo > 30 kcal nhưng cả 3 chỉ số Macro đều bằng 0g', () => {
    // Arrange
    const payload = { calories: 150, protein: 0, carbs: 0, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result.valid).toBe(false);
    expect(result.theoKcal).toBe(0);
    expect(result.discrepancyPercent).toBe(100);
    expect(result.message).toContain('đều bằng 0g');
  });

  test('TC-CV-010 [Âm] - từ chối khi Macro lớn (> 30 kcal) nhưng Calo khai báo <= 5 kcal', () => {
    // Arrange: theoKcal = 20*4 = 80 kcal, nhưng calories = 0
    const payload = { calories: 0, protein: 20, carbs: 0, fat: 0 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result.valid).toBe(false);
    expect(result.theoKcal).toBe(80);
    expect(result.discrepancyPercent).toBe(100);
    expect(result.message).toContain('lượng Calo khai báo chỉ là 0 kcal');
  });

  test('TC-CV-011 [Âm] - macro nhập số âm được tự động kẹp về 0 trước khi tính theoKcal', () => {
    // Arrange
    const payload = { calories: 200, protein: -10, carbs: -5, fat: -2 };

    // Act
    const result = validateCaloriesAndMacros(payload);

    // Assert
    expect(result.valid).toBe(false);
    expect(result.theoKcal).toBe(0);
  });

  test('TC-CV-012 [Âm] - gọi hàm không truyền đối số sẽ ném lỗi TypeError', () => {
    // Arrange & Act & Assert
    expect(() => validateCaloriesAndMacros()).toThrow(TypeError);
  });
});