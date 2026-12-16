/**
 * Tiện ích kiểm tra tương quan giữa Calo và 3 chất đa lượng (Protein, Carbs, Fat)
 * đồng nhất ngưỡng chuẩn với backend/src/utils/calorieValidator.js:
 * - Ngưỡng sai lệch: > 30% và chênh lệch tuyệt đối > 30 kcal
 * - Trường hợp cực đoan: Calo > 30 nhưng 3 macro = 0, hoặc ngược lại
 */

export const CALORIE_DISCREPANCY_THRESHOLD = 0.30
export const CALORIE_DISCREPANCY_MIN_DIFF_KCAL = 30

export function evaluateCalorieMacroDiscrepancy({
  calories,
  protein,
  carbs,
  fat,
  threshold = CALORIE_DISCREPANCY_THRESHOLD,
  minDiffKcal = CALORIE_DISCREPANCY_MIN_DIFF_KCAL,
}) {
  const p = Math.max(0, parseFloat(protein) || 0)
  const c = Math.max(0, parseFloat(carbs) || 0)
  const f = Math.max(0, parseFloat(fat) || 0)
  const theoKcal = Math.round(p * 4 + c * 4 + f * 9)
  const totalGrams = +(p + c + f).toFixed(1)

  const hasValidCalories =
    calories !== '' &&
    calories !== null &&
    calories !== undefined &&
    Number.isFinite(Number(calories)) &&
    Number(calories) >= 0
  const cal = hasValidCalories ? Number(calories) : NaN

  let discrepancyPercent = 0
  let isDiscrepancySignificant = false

  if (hasValidCalories) {
    if (cal <= 5 && theoKcal <= 5) {
      discrepancyPercent = 0
      isDiscrepancySignificant = false
    } else if (theoKcal === 0 && cal > minDiffKcal) {
      discrepancyPercent = 100
      isDiscrepancySignificant = true
    } else if (theoKcal > minDiffKcal && cal <= 5) {
      discrepancyPercent = 100
      isDiscrepancySignificant = true
    } else if (theoKcal > 0) {
      const diff = Math.abs(cal - theoKcal)
      const base = Math.max(theoKcal, cal)
      const discrepancyRatio = diff / base
      discrepancyPercent = Math.round(discrepancyRatio * 100)
      isDiscrepancySignificant = discrepancyRatio > threshold && diff > minDiffKcal
    }
  }

  return {
    theoKcal,
    totalGrams,
    discrepancyPercent,
    isDiscrepancySignificant,
    pctP: theoKcal ? Math.round(((p * 4) / theoKcal) * 100) : 0,
    pctF: theoKcal ? Math.round(((f * 9) / theoKcal) * 100) : 0,
    pctC: theoKcal ? Math.round(((c * 4) / theoKcal) * 100) : 0,
  }
}
