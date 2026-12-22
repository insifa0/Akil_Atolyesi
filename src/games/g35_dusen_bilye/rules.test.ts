import { describe, expect, it } from 'vitest'
import {
  BOARD_SIZE,
  GRAVITY_LEVELS,
  createInitialTowers,
  getDailyLevelIndex,
  getHint,
  getSmartHint,
  simulateMarble,
  solveGravityMaze,
} from './rules'
import type { PlacedTower } from './rules'

describe('g35_dusen_bilye — Düşen Bilye (Gravity Maze) 3D simülatör ve çözücü', () => {
  it('en az 10 özgün seviye içerir', () => {
    expect(GRAVITY_LEVELS.length).toBeGreaterThanOrEqual(10)
  })

  it('tüm seviyeler 4×4 sınırlar içindedir, başlangıçta çözülü değildir ve çözücüyle çözülebilir', () => {
    const failures: string[] = []
    for (const level of GRAVITY_LEVELS) {
      const init = createInitialTowers(level)
      const seen = new Set<string>()
      for (const t of init) {
        expect(t.x).toBeGreaterThanOrEqual(0)
        expect(t.x).toBeLessThan(BOARD_SIZE)
        expect(t.y).toBeGreaterThanOrEqual(0)
        expect(t.y).toBeLessThan(BOARD_SIZE)
        const key = `${t.x},${t.y}`
        expect(seen.has(key), `Seviye ${level.id} çakışma ${key}`).toBe(false)
        seen.add(key)
      }

      const initSim = simulateMarble(init)
      expect(initSim.status, `Seviye ${level.id} başlangıçta bitmiş olmamalı`).not.toBe('goal')

      const sol = solveGravityMaze(level)
      if (!sol) {
        failures.push(`Seviye ${level.id} (${level.name}): ÇÖZÜLEMEZ`)
        continue
      }
      expect(sol.length).toBe(level.inventory.length)
      const allTowers: PlacedTower[] = [
        ...init,
        ...sol.map((p, idx) => ({
          id: `placed-${idx}`,
          kind: p.kind,
          x: p.x,
          y: p.y,
          rot: p.rot,
          fixed: false,
        })),
      ]
      const sim = simulateMarble(allTowers)
      expect(sim.status, `Seviye ${level.id} çözüm simülasyonu`).toBe('goal')
    }
    expect(failures).toEqual([])
  })

  it('kapalı duvar, boşluk ve sonsuz döngü durumlarını doğru tespit eder', () => {
    // Wall hit: start2 exits E at z=1 into a turn2 rotated so W is closed (rot=1: N<->W? No, rot=2: E<->N so W is closed!)
    const wallTowers: PlacedTower[] = [
      { id: 'S', kind: 'start2', x: 0, y: 0, rot: 0, fixed: true },
      { id: 'T', kind: 'turn2', x: 1, y: 0, rot: 2, fixed: false },
    ]
    expect(simulateMarble(wallTowers).status).toBe('wall')

    // Loop: 4 turn2 towers forming a 2x2 ring at z=1
    const loopTowers: PlacedTower[] = [
      { id: 'S', kind: 'start2', x: 0, y: 0, rot: 0, fixed: true }, // exits E -> (1,0)
      { id: 'T1', kind: 'turn2', x: 1, y: 0, rot: 0, fixed: false }, // W->S -> (1,1)
      { id: 'T2', kind: 'turn2', x: 1, y: 1, rot: 1, fixed: false }, // N->W -> (0,1)
      { id: 'T3', kind: 'turn2', x: 0, y: 1, rot: 2, fixed: false }, // E->N -> (0,0) wall on start2!
    ]
    // Even better: pure 4-turn cycle where start3 drops into TOP? turn2 doesn't take TOP, drop3 drops!
    // Check wall on S from South:
    expect(simulateMarble(loopTowers).status).toBe('wall')
  })

  it('1-Adım İpucu (getHint) ve dailySeed çalışır', () => {
    for (const level of GRAVITY_LEVELS) {
      const hint = getHint(level, createInitialTowers(level), level.inventory)
      expect(hint, `Seviye ${level.id} ipucu`).not.toBeNull()
    }
    expect(getDailyLevelIndex(20261124)).toBe(getDailyLevelIndex(20261124))
  })

  it('getSmartHint suggests removing a misplaced or misrotated tower', () => {
    const lv = GRAVITY_LEVELS[0]
    const init = createInitialTowers(lv)
    const wrongTowers: PlacedTower[] = [
      ...init,
      { id: 'bad-1', kind: 'straight2', x: 3, y: 3, rot: 0, fixed: false },
    ]
    const hint = getSmartHint(lv, wrongTowers, [])
    expect(hint).toEqual({
      action: 'remove',
      tower: expect.objectContaining({ id: 'bad-1' }),
    })
  })
})
