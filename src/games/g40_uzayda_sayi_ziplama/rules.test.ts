import { describe, expect, it } from 'vitest'
import {
  advanceStep,
  createInitialState,
  getCurrentNumber,
  getNextNumber,
  getNextTenGoal,
  getSequence,
  isMultipleOfTen,
  numberToTurkish,
  stepBack,
} from './rules'

describe('g40_uzayda_sayi_ziplama', () => {
  it('generates 1..100 for ones mode and 10..100 for tens mode', () => {
    const ones = getSequence('ones')
    expect(ones).toHaveLength(100)
    expect(ones[0]).toBe(1)
    expect(ones[99]).toBe(100)

    const tens = getSequence('tens')
    expect(tens).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
  })

  it('identifies multiples of ten accurately', () => {
    expect(isMultipleOfTen(1)).toBe(false)
    expect(isMultipleOfTen(10)).toBe(true)
    expect(isMultipleOfTen(55)).toBe(false)
    expect(isMultipleOfTen(100)).toBe(true)
  })

  it('converts numbers 0..100 to Turkish words', () => {
    expect(numberToTurkish(1)).toBe('bir')
    expect(numberToTurkish(10)).toBe('on')
    expect(numberToTurkish(24)).toBe('yirmi dört')
    expect(numberToTurkish(68)).toBe('altmış sekiz')
    expect(numberToTurkish(100)).toBe('yüz')
  })

  it('advances step-by-step to completion and supports stepping back', () => {
    let state = createInitialState('tens')
    expect(getCurrentNumber(state)).toBeNull()
    expect(getNextNumber(state)).toBe(10)

    for (let i = 0; i < 9; i++) {
      state = advanceStep(state)
      expect(state.completed).toBe(false)
    }
    expect(getCurrentNumber(state)).toBe(90)
    expect(getNextNumber(state)).toBe(100)

    state = advanceStep(state)
    expect(getCurrentNumber(state)).toBe(100)
    expect(state.completed).toBe(true)
    expect(state.jumps).toBe(10)

    // Stepping beyond 100 is a no-op
    const afterEnd = advanceStep(state)
    expect(afterEnd).toBe(state)

    // Undo brings back to 90 and clears completed
    const undone = stepBack(state)
    expect(getCurrentNumber(undone)).toBe(90)
    expect(undone.completed).toBe(false)
  })

  it('computes the next multiple-of-ten milestone', () => {
    let state = createInitialState('ones')
    expect(getNextTenGoal(state)).toBe(10)
    state = advanceStep(state) // 1
    expect(getNextTenGoal(state)).toBe(10)
    for (let i = 0; i < 9; i++) state = advanceStep(state) // 10
    expect(getNextTenGoal(state)).toBe(20)
  })
})
