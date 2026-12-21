import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateCalorieMacroDiscrepancy } from '../src/utils/calorieValidator.js'
import { formatDateInputMask, isValidIsoDate, isoToDdMmYyyy, parseDdMmYyyyToIso } from '../src/utils/dateFormat.js'

test('calorie validator computes macros and percentage split', () => {
  const result = evaluateCalorieMacroDiscrepancy({ calories: 500, protein: 20, carbs: 50, fat: 20 })
  assert.equal(result.theoKcal, 460)
  assert.equal(result.totalGrams, 90)
  assert.equal(result.isDiscrepancySignificant, false)
  assert.ok(Math.abs(result.pctP + result.pctC + result.pctF - 100) <= 2)
})

test('calorie validator detects extreme and invalid calorie inputs', () => {
  assert.equal(evaluateCalorieMacroDiscrepancy({ calories: 200, protein: 0, carbs: 0, fat: 0 }).isDiscrepancySignificant, true)
  assert.equal(evaluateCalorieMacroDiscrepancy({ calories: '', protein: 10 }).discrepancyPercent, 0)
  assert.equal(evaluateCalorieMacroDiscrepancy({ calories: 0, protein: 0, carbs: 0, fat: 0 }).isDiscrepancySignificant, false)
})

test('date utilities validate leap days and round trip Vietnamese date format', () => {
  assert.equal(isValidIsoDate('2024-02-29'), true)
  assert.equal(isValidIsoDate('2023-02-29'), false)
  assert.equal(isoToDdMmYyyy('2024-02-09T00:00:00Z'), '09/02/2024')
  assert.equal(parseDdMmYyyyToIso('9/2/2024'), '2024-02-09')
  assert.equal(parseDdMmYyyyToIso('31/04/2024'), '')
  assert.equal(parseDdMmYyyyToIso('01/01/2024', { minIso: '2024-02-01' }), '')
})

test('date input mask strips letters and completes separators', () => {
  assert.equal(formatDateInputMask('09022024x'), '09/02/2024')
  assert.equal(formatDateInputMask('09-02-2024'), '09/02/2024')
})
