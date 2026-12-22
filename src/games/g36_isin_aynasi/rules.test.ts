import { describe, expect, it } from 'vitest'
import {
  GRID_SIZE,
  LASER_LEVELS,
  calculateLaserScore,
  createInitialPieces,
  getDailyLevelIndex,
  getHint,
  solveLaserMaze,
  traceLasers,
} from './rules'
import type { BoardPiece } from './rules'

describe('g36_isin_aynasi — Işın Aynası (Laser Maze) BFS ray-tracer ve çözücü', () => {
  it('en az 12 özgün seviye içerir', () => {
    expect(LASER_LEVELS.length).toBeGreaterThanOrEqual(12)
  })

  it('tüm seviyeler 5×5 sınırlar içindedir, başlangıçta çözülü değildir ve çözücüyle çözülebilir', () => {
    const failures: string[] = []
    for (const level of LASER_LEVELS) {
      const init = createInitialPieces(level)
      const seen = new Set<string>()
      for (const p of init) {
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.x).toBeLessThan(GRID_SIZE)
        expect(p.y).toBeGreaterThanOrEqual(0)
        expect(p.y).toBeLessThan(GRID_SIZE)
        const key = `${p.x},${p.y}`
        expect(seen.has(key), `Seviye ${level.id} çakışma ${key}`).toBe(false)
        seen.add(key)
      }

      const initTrace = traceLasers(init)
      expect(initTrace.allTargetsHit, `Seviye ${level.id} başlangıçta bitmiş olmamalı`).toBe(false)

      const sol = solveLaserMaze(level)
      if (!sol) {
        failures.push(`Seviye ${level.id} (${level.name}): ÇÖZÜLEMEZ`)
        continue
      }

      const allPieces: BoardPiece[] = [
        ...init,
        ...sol.map((pl, idx) => ({
          id: `placed-${idx}`,
          kind: pl.kind,
          color: pl.color,
          x: pl.x,
          y: pl.y,
          rot: pl.rot,
          fixed: false,
          rotatable: pl.kind !== 'filter',
        })),
      ]
      const solvedTrace = traceLasers(allPieces)
      expect(solvedTrace.allTargetsHit, `Seviye ${level.id} çözüm doğrulama`).toBe(true)
    }
    expect(failures).toEqual([])
  })

  it('sonsuz ayna döngüsünü (x,y,dir,color) visited kümesiyle güvenli şekilde durdurur', () => {
    // 4-mirror closed square box fed by a splitter — infinite bounce trap!
    const loopBoard: BoardPiece[] = [
      { id: 'L', kind: 'laser', x: 0, y: 1, rot: 1, color: 'red', fixed: true }, // shoots E into (1,1)
      { id: 'S', kind: 'splitter', x: 1, y: 1, rot: 0, fixed: false }, // '/' sends E->E and E->N (and S->W)
      { id: 'M1', kind: 'mirror2', x: 3, y: 1, rot: 1, fixed: false }, // '\' sends E->S
      { id: 'M2', kind: 'mirror2', x: 3, y: 3, rot: 0, fixed: false }, // '/' sends S->W
      { id: 'M3', kind: 'mirror2', x: 1, y: 3, rot: 1, fixed: false }, // '\' sends W->N -> back to splitter (1,1) -> N->E -> M1!
    ]
    const trace = traceLasers(loopBoard)
    expect(trace.loopDetected).toBe(true)
    expect(trace.segments.length).toBeGreaterThan(8)
    expect(trace.segments.length).toBeLessThan(100)
  })

  it('renk filtresi ve yönlü hedef kontrolünü doğru uygular', () => {
    // Red laser hits blue target -> wrongTargetIds
    const wrongColor = traceLasers([
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red', fixed: true },
      { id: 'T', kind: 'target', x: 4, y: 2, rot: 3, color: 'blue', fixed: true },
    ])
    expect(wrongColor.allTargetsHit).toBe(false)
    expect(wrongColor.wrongTargetIds.has('T')).toBe(true)

    // With blue filter in between -> hit!
    const rightColor = traceLasers([
      { id: 'L', kind: 'laser', x: 0, y: 2, rot: 1, color: 'red', fixed: true },
      { id: 'F', kind: 'filter', x: 2, y: 2, rot: 0, color: 'blue', fixed: false },
      { id: 'T', kind: 'target', x: 4, y: 2, rot: 3, color: 'blue', fixed: true },
    ])
    expect(rightColor.allTargetsHit).toBe(true)
    expect(rightColor.hitTargetIds.has('T')).toBe(true)
  })

  it('1-Adım İpucu (getHint) ve dailySeed her seviyede çalışır', () => {
    for (const level of LASER_LEVELS) {
      const hint = getHint(level, createInitialPieces(level), level.inventory)
      expect(hint, `Seviye ${level.id} ipucu`).not.toBeNull()
    }
    expect(getDailyLevelIndex(20261124)).toBe(getDailyLevelIndex(20261124))
  })

  it('Seviye 6 tam olarak 2 ayna ile çözülür ve skor yerleştirilen parça sayısına göre hesaplanır', () => {
    const level6 = LASER_LEVELS.find((l) => l.id === 6)!
    expect(level6.inventory).toHaveLength(2)
    expect(solveLaserMaze(level6)).toHaveLength(2)
    expect(calculateLaserScore(0)).toBe(500)
    expect(calculateLaserScore(2)).toBe(780)
    expect(calculateLaserScore(5)).toBe(1200)
    expect(calculateLaserScore(-3)).toBe(500)
  })
})
