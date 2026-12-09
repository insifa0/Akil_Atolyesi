import { describe, expect, it } from 'vitest'
import { calculateRoundScore, findMatchingCells, generateLookRound } from './rules'

describe('g25_hizli_goz — Hızlı Göz rules', () => {
  it('guarantees exactly 1 correct answer across 120 generated rounds and all difficulties', () => {
    const difficulties = ['kolay', 'orta', 'zor'] as const
    for (const diff of difficulties) {
      for (let i = 0; i < 40; i++) {
        const round = generateLookRound(12345 + i * 7, i, diff)
        const matches = findMatchingCells(round.grid, round.task)
        expect(matches.length).toBe(1)
        expect(matches[0]).toBe(round.answerIndex)
        expect(round.answerIndex).toBeGreaterThanOrEqual(0)
        expect(round.answerIndex).toBeLessThan(round.grid.length)
      }
    }
  })

  it('produces identical deterministic rounds for the same dailySeed', () => {
    const a = generateLookRound(987654, 3, 'orta')
    const b = generateLookRound(987654, 3, 'orta')
    expect(a).toEqual(b)
  })

  it('awards higher score for faster reactions and streaks', () => {
    expect(calculateRoundScore(3, 800)).toBeGreaterThan(calculateRoundScore(0, 3500))
    expect(calculateRoundScore(0, 5000)).toBe(10)
  })
})
