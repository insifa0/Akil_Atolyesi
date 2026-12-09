import { describe, expect, it } from 'vitest'
import { createPond, isSolved, jump, legalJumps, LEVELS, PATHS, solutionHint } from './rules'

describe('Kurbağa', () => {
  it.each(LEVELS)('$name ipuçlarıyla çözülebilir', ({ gold, greens }) => {
    let pond = createPond(gold, greens)
    const connected = (a: number, b: number) =>
      PATHS.some(({ from, to }) => from === Math.min(a, b) && to === Math.max(a, b))

    for (const _ of greens) {
      const move = solutionHint(pond)
      expect(move).not.toBeNull()
      if (!move) throw new Error('Çözüm hamlesi bulunamadı.')
      expect(legalJumps(pond)).toContainEqual(move)
      expect(connected(move.from, move.over)).toBe(true)
      expect(connected(move.over, move.to)).toBe(true)
      pond = jump(pond, move)
    }

    expect(isSolved(pond)).toBe(true)
    expect(pond.filter(Boolean)).toEqual(['gold'])
  })

  it('altın kurbağanın üzerinden, boş nilüfer üzerinden veya dolu nilüfere sıçratmaz', () => {
    const jumpsFromA = (gold: string, greens: string) =>
      legalJumps(createPond(gold, greens)).filter(({ from }) => from === 0)
    expect(jumpsFromA('D', 'A')).toEqual([])
    expect(jumpsFromA('A', 'G')).toEqual([])
    expect(jumpsFromA('A', 'DG')).toEqual([])
    expect(jumpsFromA('A', 'D')).toEqual([{ from: 0, over: 3, to: 6 }])
  })
})
