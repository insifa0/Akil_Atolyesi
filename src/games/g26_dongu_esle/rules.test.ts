import { describe, expect, it } from 'vitest'
import {
  applyBoardAction,
  computeOptimalMoves,
  countMatchedTiles,
  generateLoopLevel,
  isBoardSolved,
  solveBoardActions,
} from './rules'

describe('g26_dongu_esle — Döngü Eşle rules', () => {
  it('generates 100% reachable levels with exact optimal move counts', () => {
    for (let lv = 1; lv <= 15; lv++) {
      const puzzle = generateLoopLevel(4242, lv)
      expect(puzzle.initial.length).toBe(9)
      expect(puzzle.target.length).toBe(9)
      expect(puzzle.optimalMoves).toBeGreaterThanOrEqual(2)
      expect(puzzle.moveBudget).toBeGreaterThanOrEqual(puzzle.optimalMoves)
      expect(isBoardSolved(puzzle.initial, puzzle.target)).toBe(false)

      const solution = solveBoardActions(puzzle.initial, puzzle.target)
      expect(solution.length).toBe(puzzle.optimalMoves)

      let cur = puzzle.initial
      for (const step of solution) {
        cur = applyBoardAction(cur, step.index, step.action)
      }
      expect(isBoardSolved(cur, puzzle.target)).toBe(true)
      expect(countMatchedTiles(cur, puzzle.target)).toBe(9)
      expect(computeOptimalMoves(cur, puzzle.target)).toBe(0)
    }
  })

  it('is deterministic for a given dailySeed and level', () => {
    const a = generateLoopLevel(20261124, 5)
    const b = generateLoopLevel(20261124, 5)
    expect(a).toEqual(b)
  })
})
