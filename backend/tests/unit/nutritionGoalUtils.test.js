const {
  MACRO_RATIOS,
  buildNutritionGoal,
  calculateNutritionProposal,
} = require('../../src/utils/nutritionGoalUtils');

describe('nutritionGoalUtils.js - Tính toán mục tiêu dinh dưỡng và Macro', () => {
  // =========================================================================
  // 1. Hàm buildNutritionGoal(goal, calorieTarget, macroPercentages, customized)
  // =========================================================================
  describe('buildNutritionGoal', () => {
    test('TC-NG-001 [Dương] - tính đúng số gram Protein, Carbs, Fat từ calorieTarget và tỷ lệ phần trăm', () => {
      // Arrange: 2000 kcal, tỷ lệ 30% P / 40% C / 30% F
      // proteinG = round(2000 * 30 / 400) = 150g
      // carbsG   = round(2000 * 40 / 400) = 200g
      // fatG     = round(2000 * 30 / 900) = round(66.67) = 67g
      const macros = { protein: 30, carbs: 40, fat: 30 };

      // Act
      const result = buildNutritionGoal('lose_weight', 2000, macros, true);

      // Assert
      expect(result).toEqual({
        goal: 'lose_weight',
        calorieTarget: 2000,
        macroPercentages: macros,
        proteinG: 150,
        carbsG: 200,
        fatG: 67,
        customized: true,
      });
    });

    test('TC-NG-002 [Dương] - mặc định customized là false khi không truyền tham số thứ 4', () => {
      // Arrange & Act
      const result = buildNutritionGoal('maintain_weight', 2000, MACRO_RATIOS.maintain_weight);

      // Assert
      expect(result.customized).toBe(false);
    });

    test('TC-NG-003 [Biên] - làm tròn calorieTarget dạng số thập phân trước khi tính gram Macro', () => {
      // Arrange & Act
      const result = buildNutritionGoal('maintain_weight', 1800.6, { protein: 25, carbs: 50, fat: 25 });

      // Assert
      expect(result.calorieTarget).toBe(1801);
      expect(result.proteinG).toBe(Math.round((1801 * 25) / 400));
    });

    test.each([
      ['TC-NG-004 [Âm]', null],
      ['TC-NG-005 [Âm]', 0],
      ['TC-NG-006 [Âm]', 'khong-hop-le'],
      ['TC-NG-007 [Âm]', NaN],
    ])('%s - calorieTarget = %p trả về null', (testName, invalidCalorie) => {
      // Arrange & Act
      const result = buildNutritionGoal('lose_weight', invalidCalorie, MACRO_RATIOS.lose_weight);

      // Assert
      expect(result).toBeNull();
    });
  });

  // =========================================================================
  // 2. Hàm calculateNutritionProposal(metrics, goal, gender)
  // =========================================================================
  describe('calculateNutritionProposal', () => {
    test('TC-NG-008 [Dương] - đề xuất mục tiêu giảm cân cho Nam dùng tỷ lệ MACRO_RATIOS.lose_weight', () => {
      // Arrange: TDEE = 2500 -> deficit = min(500, 500) = 500 -> target = 2000 kcal
      const metrics = { bmr: 1600, tdee: 2500 };

      // Act
      const proposal = calculateNutritionProposal(metrics, 'lose_weight', 'male');

      // Assert
      expect(proposal).toEqual({
        goal: 'lose_weight',
        calorieTarget: 2000,
        macroPercentages: MACRO_RATIOS.lose_weight,
        proteinG: 150,
        carbsG: 200,
        fatG: 67,
        customized: false,
      });
    });

    test('TC-NG-009 [Dương] - đề xuất mục tiêu tăng cân cộng 350 kcal và dùng tỷ lệ 25/55/20', () => {
      // Arrange: TDEE = 2000 -> target = 2350 kcal
      const metrics = { bmr: 1500, tdee: 2000 };

      // Act
      const proposal = calculateNutritionProposal(metrics, 'gain_weight', 'female');

      // Assert
      expect(proposal.calorieTarget).toBe(2350);
      expect(proposal.macroPercentages).toEqual({ protein: 25, carbs: 55, fat: 20 });
    });

    test('TC-NG-010 [Âm] - metrics không hợp lệ trả về null', () => {
      // Arrange & Act & Assert
      expect(calculateNutritionProposal(null, 'lose_weight', 'male')).toBeNull();
      expect(calculateNutritionProposal({ bmr: 0, tdee: 2000 }, 'maintain_weight', 'male')).toBeNull();
    });

    test('TC-NG-011 [Âm] - truyền goal không có trong MACRO_RATIOS sẽ ném lỗi TypeError', () => {
      // Arrange
      const metrics = { bmr: 1500, tdee: 2000 };

      // Act & Assert: MACRO_RATIOS['unknown_goal'] là undefined nên đọc .protein sẽ ném TypeError
      expect(() => calculateNutritionProposal(metrics, 'unknown_goal', 'male')).toThrow(TypeError);
    });
  });
});