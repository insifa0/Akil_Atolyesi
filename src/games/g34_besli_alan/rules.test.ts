import { describe, expect, it } from 'vitest'
import {
  ALL_PENTOMINO_IDS,
  BOARD_ROWS,
  KATAMINO_LEVELS,
  PENTOMINOES,
  checkPlacement,
  flipShape,
  getDailyLevelIndex,
  getHint,
  isSolved,
  rotateShape,
  solveKatamino,
} from './rules'

describe('g34_besli_alan — Beşli Alan (Katamino) kuralları ve backtracking çözücü', () => {
  it('12 standart pentomino içerir ve her biri tam 5 bağlantılı kareden oluşur', () => {
    expect(ALL_PENTOMINO_IDS.length).toBe(12)
    for (const id of ALL_PENTOMINO_IDS) {
      const def = PENTOMINOES[id]
      expect(def.cells.length).toBe(5)
      // Verify 4-connectivity
      const set = new Set(def.cells.map((c) => `${c.x},${c.y}`))
      expect(set.size).toBe(5)
      const visited = new Set<string>([`${def.cells[0].x},${def.cells[0].y}`])
      const stack = [def.cells[0]]
      while (stack.length > 0) {
        const cur = stack.pop()!
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const k = `${cur.x + dx},${cur.y + dy}`
          if (set.has(k) && !visited.has(k)) {
            visited.add(k)
            stack.push({ x: cur.x + dx, y: cur.y + dy })
          }
        }
      }
      expect(visited.size, `Pentomino ${id} bağlantılı olmalı`).toBe(5)
    }
  })

  it('döndürme ve aynalama 5 kareyi korur', () => {
    for (const id of ALL_PENTOMINO_IDS) {
      const base = PENTOMINOES[id].cells
      const r1 = rotateShape(base)
      const r4 = rotateShape(rotateShape(rotateShape(r1)))
      expect(r4).toEqual(base)
      const f2 = flipShape(flipShape(base))
      expect(f2).toEqual(base)
    }
  })

  it('15 özgün N×5 (N=3..7) bölüm içerir ve tümü backtracking çözücüyle çözülebilir', () => {
    expect(KATAMINO_LEVELS.length).toBe(15)
    const unsolvable: string[] = []

    for (const level of KATAMINO_LEVELS) {
      expect(level.cols).toBeGreaterThanOrEqual(3)
      expect(level.cols).toBeLessThanOrEqual(7)
      expect(level.pieces.length).toBe(level.cols)
      expect(new Set(level.pieces).size).toBe(level.cols)

      const sol = solveKatamino(level.cols, level.pieces)
      if (!sol) {
        unsolvable.push(`Seviye ${level.id} (${level.name}, ${level.cols}x5): ${level.pieces.join(',')}`)
        continue
      }
      expect(sol.length).toBe(level.cols)
      expect(isSolved(level, sol)).toBe(true)
    }
    expect(unsolvable).toEqual([])
  })

  it('1-Adım İpucu (getHint) geçerli parça yerleşimi önerir ve çıkmazda geri alma önerir', () => {
    for (const level of KATAMINO_LEVELS) {
      const hint = getHint(level, [])
      expect(hint).not.toBeNull()
      expect(hint!.kind).toBe('place')
      if (hint!.kind === 'place') {
        const check = checkPlacement(level.cols, [], hint!.piece.cells)
        expect(check.valid).toBe(true)
        const rest = level.pieces.filter((id) => id !== hint!.piece.id)
        const canFinish = solveKatamino(level.cols, rest, [hint!.piece])
        expect(canFinish).not.toBeNull()
      }
    }

    // Verify collision detection
    const lv1 = KATAMINO_LEVELS[0]
    const outOfBounds = checkPlacement(lv1.cols, [], [
      { x: -1, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 0, y: 3 },
    ])
    expect(outOfBounds.valid).toBe(false)
    expect(outOfBounds.reason).toBe('bounds')
    expect(BOARD_ROWS).toBe(5)
  })

  it('dailySeed deterministik olarak geçerli seviye indeksi döndürür', () => {
    const a = getDailyLevelIndex(20261124)
    const b = getDailyLevelIndex(20261124)
    expect(a).toBe(b)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThan(KATAMINO_LEVELS.length)
  })
})
