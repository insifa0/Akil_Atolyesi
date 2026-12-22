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

  it('provides non-spoiler bridge-through-ten hint with accurate Turkish suffixes', () => {
    const addHint = getKankaBridgeHint({ op: '+', a: 8, b: 5, answer: 13 })
    expect(addHint).toContain('8 + 2 = 10')
    expect(addHint).toContain('10 + 3 = ?')
    expect(addHint).not.toContain('13')

    const addHint6 = getKankaBridgeHint({ op: '+', a: 6, b: 6, answer: 12 })
    expect(addHint6).toContain('6’nın kankası 4')
    expect(addHint6).toContain('2’yi ekle')
    expect(addHint6).not.toContain('12')

    const addNonCross = getKankaBridgeHint({ op: '+', a: 4, b: 3, answer: 7 })
    expect(addNonCross).not.toContain('7')

    const subHint = getKankaBridgeHint({ op: '-', a: 14, b: 6, answer: 8 })
    expect(subHint).toContain('14’ten')
    expect(subHint).toContain('10’a in')
    expect(subHint).toContain('10 - 2 = ?')
    expect(subHint).not.toContain('= 8')

    const subHint15 = getKankaBridgeHint({ op: '-', a: 15, b: 7, answer: 8 })
    expect(subHint15).toContain('15’ten')
    expect(subHint15).toContain('2’yi çıkar')
  })

  it('produces unique questions in each 10-question deck including mixed mode', () => {
    for (const mode of ['add', 'sub', 'mixed'] as const) {
      for (const seed of [1, 42, 777, 2026]) {
        const deck = generateMath20Deck(mode, seed)
        expect(deck).toHaveLength(MATH20_ROUND_COUNT)
        const keys = new Set(deck.map((q) => `${q.op}:${q.a}:${q.b}`))
        expect(keys.size).toBe(MATH20_ROUND_COUNT)
      }
    }
  })
})
