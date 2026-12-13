import { describe, expect, it } from 'vitest'
import { generateMath20Deck, getKankaBridgeHint, MATH20_ROUND_COUNT } from './rules'

describe('g42_yirmi_icinde_islemler', () => {
  it('generates 10 valid addition questions within 0..20', () => {
    const deck = generateMath20Deck('add', 101)
    expect(deck).toHaveLength(MATH20_ROUND_COUNT)
    for (const q of deck) {
      expect(q.op).toBe('+')
      expect(q.a + q.b).toBe(q.answer)
      expect(q.answer).toBeGreaterThanOrEqual(1)
      expect(q.answer).toBeLessThanOrEqual(20)
    }
  })

  it('generates 10 valid subtraction questions within 0..20', () => {
    const deck = generateMath20Deck('sub', 202)
    expect(deck).toHaveLength(MATH20_ROUND_COUNT)
    for (const q of deck) {
      expect(q.op).toBe('-')
      expect(q.a - q.b).toBe(q.answer)
      expect(q.a).toBeLessThanOrEqual(20)
      expect(q.answer).toBeGreaterThanOrEqual(1)
    }
  })

  it('provides bridge-through-ten hint for crossing 10', () => {
    const addHint = getKankaBridgeHint({ op: '+', a: 8, b: 5, answer: 13 })
    expect(addHint).toContain('8 + 2 = 10')

    const subHint = getKankaBridgeHint({ op: '-', a: 14, b: 6, answer: 8 })
    expect(subHint).toContain('10’a in')
  })
})
