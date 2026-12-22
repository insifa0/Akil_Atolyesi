import { describe, expect, it } from 'vitest'
import {
  DIFFERENCES_PER_SCENE,
  SCENES,
  checkSpotTap,
  clampPan,
  generateSpotPuzzle,
} from './rules'

describe('g30_farki_bul — Farkı Bul rules', () => {
  it('provides at least 8 scenes and generates exact 5 distinct differences per scene', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(8)
    for (let i = 0; i < SCENES.length; i++) {
      const puzzle = generateSpotPuzzle(20261124, i)
      expect(puzzle.differences.length).toBe(DIFFERENCES_PER_SCENE)
      const ids = new Set(puzzle.differences.map((d) => d.id))
      expect(ids.size).toBe(DIFFERENCES_PER_SCENE)
    }
  })

  it('detects hits, prevents duplicate scoring on already-found spots, and reports misses', () => {
    const puzzle = generateSpotPuzzle(101, 0)
    const first = puzzle.differences[0]
    const found = new Set<string>()

    const hit = checkSpotTap(first.x, first.y, puzzle.differences, found)
    expect(hit.status).toBe('found')
    found.add(first.id)

    const dup = checkSpotTap(first.x + 2, first.y - 2, puzzle.differences, found)
    expect(dup.status).toBe('already_found')

    const miss = checkSpotTap(359, 209, puzzle.differences, found)
    expect(miss.status).toBe('miss')
  })

  it('clamps synchronized zoom panning cleanly and preserves dailySeed determinism', () => {
    expect(clampPan(500, -500, 1)).toEqual({ panX: 0, panY: 0 })
    const clamped = clampPan(500, -500, 1.6)
    expect(clamped.panX).toBeLessThan(100)
    expect(clamped.panY).toBeGreaterThan(-100)

    expect(generateSpotPuzzle(20261124, 3)).toEqual(generateSpotPuzzle(20261124, 3))
  })

  it('prefers an unfound difference when hit areas overlap', () => {
    type Diff = Parameters<typeof checkSpotTap>[2][number]
    const a = { id: 'a', x: 50, y: 50, radius: 30 } as unknown as Diff
    const b = { id: 'b', x: 70, y: 50, radius: 30 } as unknown as Diff
    // Tap nearer to a, but a is already found -> b must be reported
    const out = checkSpotTap(55, 50, [a, b], new Set(['a']))
    expect(out.status).toBe('found')
    if (out.status === 'found') expect(out.diff.id).toBe('b')
    // Both found -> already_found
    expect(checkSpotTap(55, 50, [a, b], new Set(['a', 'b'])).status).toBe('already_found')
    // Neither found -> nearest wins
    const near = checkSpotTap(68, 50, [a, b], new Set())
    if (near.status === 'found') expect(near.diff.id).toBe('b')
  })

  it('cycles through all scenes without repetition across consecutive scene indices', () => {
    for (const seed of [1, 42, 20261124]) {
      const ids = Array.from({ length: SCENES.length }, (_, i) => generateSpotPuzzle(seed, i).scene.id)
      expect(new Set(ids).size).toBe(SCENES.length)
    }
  })
})
