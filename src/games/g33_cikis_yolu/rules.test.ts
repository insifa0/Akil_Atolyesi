import { describe, expect, it } from 'vitest'
import {
  EXIT_ROW,
  GRID_SIZE,
  RUSH_LEVELS,
  applyMove,
  createInitialState,
  getDailyLevelIndex,
  getHint,
  isWon,
  solveRushHour,
} from './rules'

describe('g33_cikis_yolu — Çıkış Yolu (Rush Hour) kuralları ve BFS çözücü', () => {
  it('en az 15 özgün seviye içerir', () => {
    expect(RUSH_LEVELS.length).toBeGreaterThanOrEqual(15)
  })

  it('tüm seviyelerde araçlar çakışmaz, sınırlar içindedir ve hedef araç 2. satırdadır', () => {
    for (const level of RUSH_LEVELS) {
      const seen = new Set<string>()
      const targets = level.vehicles.filter((v) => v.isTarget)
      expect(targets.length, `Seviye ${level.id} tam 1 hedef araç`).toBe(1)
      expect(targets[0].axis).toBe('h')
      expect(targets[0].y).toBe(EXIT_ROW)

      for (const v of level.vehicles) {
        for (let k = 0; k < v.len; k++) {
          const cx = v.axis === 'h' ? v.x + k : v.x
          const cy = v.axis === 'v' ? v.y + k : v.y
          expect(cx, `Seviye ${level.id} araç ${v.id}`).toBeGreaterThanOrEqual(0)
          expect(cx, `Seviye ${level.id} araç ${v.id}`).toBeLessThan(GRID_SIZE)
          expect(cy, `Seviye ${level.id} araç ${v.id}`).toBeGreaterThanOrEqual(0)
          expect(cy, `Seviye ${level.id} araç ${v.id}`).toBeLessThan(GRID_SIZE)
          const key = `${cx},${cy}`
          expect(seen.has(key), `Seviye ${level.id} çakışma ${key} (${v.id})`).toBe(false)
          seen.add(key)
        }
      }
      const init = createInitialState(level)
      expect(isWon(level, init.positions)).toBe(false)
    }
  })

  it('tüm 15 seviye BFS çözücü ile çözülebilir ve par en kısa hamle sayısına eşittir', () => {
    const report: string[] = []
    for (const level of RUSH_LEVELS) {
      const res = solveRushHour(level)
      if (!res.solvable) {
        report.push(`Seviye ${level.id} (${level.name}): ÇÖZÜLEMEZ`)
        continue
      }
      if (res.minMoves !== level.par) {
        report.push(`Seviye ${level.id} (${level.name}): minMoves=${res.minMoves}, par=${level.par}`)
      }
      let state = createInitialState(level)
      for (const m of res.moves) {
        const next = applyMove(state, level, m)
        expect(next).not.toBeNull()
        state = next!
      }
      expect(isWon(level, state.positions)).toBe(true)
    }
    expect(report).toEqual([])
  })

  it('seviyeler artan zorluk sırasındadır ve 1-Adım İpucu mesafeyi 1 azaltır', () => {
    for (let i = 1; i < RUSH_LEVELS.length; i++) {
      expect(RUSH_LEVELS[i].par).toBeGreaterThanOrEqual(RUSH_LEVELS[i - 1].par)
    }
    for (const level of RUSH_LEVELS) {
      const init = createInitialState(level)
      const hint = getHint(level, init.positions)
      expect(hint).not.toBeNull()
      const next = applyMove(init, level, hint!)
      expect(next).not.toBeNull()
      const after = solveRushHour(level, next!.positions)
      expect(after.solvable).toBe(true)
      expect(after.minMoves).toBe(level.par - 1)
    }
  })

  it('dailySeed deterministik olarak geçerli seviye seçer', () => {
    const a = getDailyLevelIndex(20261124)
    const b = getDailyLevelIndex(20261124)
    expect(a).toBe(b)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThan(RUSH_LEVELS.length)
  })
})
