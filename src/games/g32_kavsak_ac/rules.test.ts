import { describe, expect, it } from 'vitest'
import {
  GRID_SIZE,
  KAVSAK_LEVELS,
  applyMove,
  createInitialState,
  getDailyLevelIndex,
  getHint,
  isBarrierOpen,
  isWon,
  solveKavsak,
} from './rules'

describe('g32_kavsak_ac — Kavşak Aç kuralları ve BFS çözücü', () => {
  it('en az 12 özgün seviye içerir', () => {
    expect(KAVSAK_LEVELS.length).toBeGreaterThanOrEqual(12)
  })

  it('tüm seviyelerde çakışma yok, sınırlar geçerli ve başlangıçta bariyer kilitli', () => {
    for (const level of KAVSAK_LEVELS) {
      const seen = new Set<string>()
      for (const b of level.blocks) {
        for (let k = 0; k < b.len; k++) {
          const cx = b.axis === 'h' ? b.x + k : b.x
          const cy = b.axis === 'v' ? b.y + k : b.y
          expect(cx, `Seviye ${level.id} blok ${b.id} x`).toBeGreaterThanOrEqual(0)
          expect(cx, `Seviye ${level.id} blok ${b.id} x`).toBeLessThan(GRID_SIZE)
          expect(cy, `Seviye ${level.id} blok ${b.id} y`).toBeGreaterThanOrEqual(0)
          expect(cy, `Seviye ${level.id} blok ${b.id} y`).toBeLessThan(GRID_SIZE)
          const key = `${cx},${cy}`
          expect(seen.has(key), `Seviye ${level.id} çakışma: ${key} (${b.id})`).toBe(false)
          seen.add(key)
        }
      }
      const init = createInitialState(level)
      expect(isBarrierOpen(level, init.positions), `Seviye ${level.id} başlangıçta bariyer kapalı olmalı`).toBe(false)
      expect(isWon(level, init.positions), `Seviye ${level.id} başlangıçta bitmiş olmamalı`).toBe(false)
    }
  })

  it('tüm seviyeler BFS çözücü ile çözülebilir ve par değeri optimal hamle sayısına eşittir', () => {
    const mismatches: string[] = []
    for (const level of KAVSAK_LEVELS) {
      const res = solveKavsak(level)
      if (!res.solvable) {
        mismatches.push(`Seviye ${level.id} (${level.name}): ÇÖZÜLEMEZ`)
        continue
      }
      if (res.minMoves !== level.par) {
        mismatches.push(`Seviye ${level.id} (${level.name}): minMoves=${res.minMoves}, par=${level.par}`)
      }
      let state = createInitialState(level)
      for (const m of res.moves) {
        const next = applyMove(state, level, m)
        expect(next, `Seviye ${level.id} çözüm hamlesi geçerli olmalı`).not.toBeNull()
        state = next!
      }
      expect(isBarrierOpen(level, state.positions)).toBe(true)
      expect(isWon(level, state.positions)).toBe(true)
    }
    expect(mismatches).toEqual([])
  })

  it('1-Adım İpucu (getHint) her seviyede geçerli ve hedefe yaklaştıran hamle döndürür', () => {
    for (const level of KAVSAK_LEVELS) {
      const state = createInitialState(level)
      const hint = getHint(level, state.positions)
      expect(hint).not.toBeNull()
      const next = applyMove(state, level, hint!)
      expect(next).not.toBeNull()
      const after = solveKavsak(level, next!.positions)
      expect(after.solvable).toBe(true)
      expect(after.minMoves).toBe(level.par - 1)
    }
  })

  it('dailySeed deterministik olarak geçerli seviye indeksi döndürür', () => {
    const idx1 = getDailyLevelIndex(20261124)
    const idx2 = getDailyLevelIndex(20261124)
    expect(idx1).toBe(idx2)
    expect(idx1).toBeGreaterThanOrEqual(0)
    expect(idx1).toBeLessThan(KAVSAK_LEVELS.length)
  })
})
