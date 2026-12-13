import { describe, expect, it } from 'vitest'
import { evaluateKankaChoice, generateKankaDeck, KANKA_ROUND_COUNT } from './rules'

describe('g41_kankalar', () => {
  it('generates 11 ordered questions from 0 to 10 summing to 10', () => {
    const deck = generateKankaDeck('ordered', 123)
    expect(deck).toHaveLength(KANKA_ROUND_COUNT)
    expect(deck.map((q) => q.given)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    for (const q of deck) {
      expect(q.given + q.answer).toBe(10)
    }
  })

  it('generates deterministic mixed deck covering all 0..10 pairs', () => {
    const a = generateKankaDeck('mixed', 42)
    const b = generateKankaDeck('mixed', 42)
    expect(a).toEqual(b)
    expect(new Set(a.map((q) => q.given)).size).toBe(11)
  })

  it('evaluates choices with helpful directional hints', () => {
    const q = { given: 3, answer: 7, animalIndex: 0 }
    expect(evaluateKankaChoice(q, 7)).toEqual({ correct: true, hint: 'exact' })
    expect(evaluateKankaChoice(q, 4)).toEqual({ correct: false, hint: 'too_small' })
    expect(evaluateKankaChoice(q, 9)).toEqual({ correct: false, hint: 'too_large' })
  })
})
