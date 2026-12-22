import { describe, expect, it } from 'vitest'
import {
  ILLUSTRATIONS,
  PAINT_PALETTE,
  evaluateColoring,
  generateColoringRound,
} from './rules'

describe('g29_hafiza_boya — Hafıza Boya rules', () => {
  it('provides at least 8 unique illustrations, each with 6 to 9 distinct clickable regions', () => {
    expect(ILLUSTRATIONS.length).toBeGreaterThanOrEqual(8)
    const ids = new Set(ILLUSTRATIONS.map((i) => i.id))
    expect(ids.size).toBe(ILLUSTRATIONS.length)

    for (const ill of ILLUSTRATIONS) {
      expect(ill.regions.length).toBeGreaterThanOrEqual(6)
      expect(ill.regions.length).toBeLessThanOrEqual(9)
      const regIds = new Set(ill.regions.map((r) => r.id))
      expect(regIds.size).toBe(ill.regions.length)
      for (const r of ill.regions) {
        expect(r.d.length).toBeGreaterThan(5)
      }
    }
  })

  it('generates deterministic daily rounds with valid palette colors', () => {
    const validIds = new Set(PAINT_PALETTE.map((p) => p.id))
    const a = generateColoringRound(20261124, 0)
    const b = generateColoringRound(20261124, 0)
    expect(a).toEqual(b)

    for (let i = 0; i < 8; i++) {
      const round = generateColoringRound(999, i)
      const assigned = Object.values(round.targetColors)
      expect(assigned.length).toBe(round.illustration.regions.length)
      for (const c of assigned) {
        expect(validIds.has(c)).toBe(true)
      }
      expect(new Set(assigned).size).toBeGreaterThanOrEqual(4)
    }
  })

  it('scores perfect and partial coloring accurately', () => {
    const round = generateColoringRound(42, 0)
    const perfect = evaluateColoring(round.targetColors, round.targetColors)
    expect(perfect.correct).toBe(round.illustration.regions.length)
    expect(perfect.accuracyPct).toBe(100)
    expect(perfect.points).toBe(round.illustration.regions.length * 15 + 35)

    const empty = evaluateColoring(round.targetColors, {})
    expect(empty.correct).toBe(0)
    expect(empty.accuracyPct).toBe(0)
    expect(empty.points).toBe(0)
  })

  it('cycles through distinct illustrations across a 4-round session', () => {
    for (const seed of [1, 42, 999, 20261124]) {
      const ids = Array.from({ length: 4 }, (_, i) => generateColoringRound(seed, i).illustration.id)
      expect(new Set(ids).size).toBe(4)
    }
  })
})
