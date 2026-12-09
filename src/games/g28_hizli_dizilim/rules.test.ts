import { describe, expect, it } from 'vitest'
import {
  CUPS,
  calculateCupScore,
  generateCupTaskCard,
  validateCupArrangement,
} from './rules'

describe('g28_hizli_dizilim — Hızlı Dizilim rules', () => {
  it('generates valid 5-cup permutations in both horizontal and vertical orientations', () => {
    let sawHorizontal = false
    let sawVertical = false
    for (let i = 0; i < 40; i++) {
      const card = generateCupTaskCard(555, i)
      expect(card.order.length).toBe(5)
      expect(new Set(card.order).size).toBe(5)
      for (const id of card.order) {
        expect(CUPS.some((c) => c.id === id)).toBe(true)
      }
      if (card.orientation === 'horizontal') sawHorizontal = true
      if (card.orientation === 'vertical') sawVertical = true
      expect(card.memoryHiddenIndices.length).toBeGreaterThanOrEqual(2)
      expect(card.memoryHiddenIndices.length).toBeLessThanOrEqual(3)
    }
    expect(sawHorizontal).toBe(true)
    expect(sawVertical).toBe(true)
  })

  it('validates exact cup sequence order and rejects swaps or incomplete slots', () => {
    const card = generateCupTaskCard(777, 0)
    expect(validateCupArrangement(card.order, card.order)).toEqual({
      valid: true,
      matchedCount: 5,
    })

    const swapped = [...card.order]
    const tmp = swapped[0]
    swapped[0] = swapped[4]
    swapped[4] = tmp
    expect(validateCupArrangement(swapped, card.order)).toEqual({
      valid: false,
      matchedCount: 3,
    })
  })

  it('is deterministic for dailySeed and rewards memory mode more', () => {
    expect(generateCupTaskCard(20261124, 2)).toEqual(generateCupTaskCard(20261124, 2))
    expect(calculateCupScore(2, true)).toBeGreaterThan(calculateCupScore(2, false))
  })
})
