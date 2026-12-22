import { describe, expect, it } from 'vitest'
import {
  EXIT_ROW,
  GRID_SIZE,
  applySlideMove,
  buildOccupancyFlat,
  getInitialPiecePositions,
  getPieceRect,
  getValidSlideRange,
  isTargetAtExit,
  solveSlidingBfs,
} from './rushHour'
import type { SlidingPiece } from './rushHour'

describe('core/rushHour', () => {
  const sample: SlidingPiece[] = [
    { axis: 'h', len: 2, x: 1, y: EXIT_ROW }, // target
    { axis: 'v', len: 2, x: 4, y: 1 }, // blocker in front of exit
  ]

  it('computes initial positions, piece rects, and flat occupancy grid', () => {
    const pos = getInitialPiecePositions(sample)
    expect(pos).toEqual([1, 1])
    expect(getPieceRect(sample[0], pos[0])).toEqual({ x: 1, y: 2, w: 2, h: 1 })
    expect(getPieceRect(sample[1], pos[1])).toEqual({ x: 4, y: 1, w: 1, h: 2 })

    const grid = buildOccupancyFlat(sample, pos)
    expect(grid.length).toBe(GRID_SIZE * GRID_SIZE)
    expect(grid[2 * GRID_SIZE + 1]).toBe(0)
    expect(grid[2 * GRID_SIZE + 4]).toBe(1)
    expect(grid[0]).toBe(-1)
  })

  it('computes valid slide ranges and rejects invalid moves', () => {
    const pos = getInitialPiecePositions(sample)
    expect(getValidSlideRange(sample, pos, 0)).toEqual({ min: 0, max: 2 })
    expect(applySlideMove(sample, pos, 0, 3)).toBeNull()
    expect(applySlideMove(sample, pos, 0, 1)).toBeNull()
    expect(applySlideMove(sample, pos, 1, 3)).toEqual([1, 3])
  })

  it('solves optimal sliding path via BFS with custom goal predicate', () => {
    const pos = getInitialPiecePositions(sample)
    const res = solveSlidingBfs(sample, pos, (p) => isTargetAtExit(sample, p, 0))
    expect(res.solvable).toBe(true)
    expect(res.minMoves).toBe(2)
    let cur = pos
    for (const m of res.moves) {
      const next = applySlideMove(sample, cur, m.pieceIndex, m.toPos)
      expect(next).not.toBeNull()
      cur = next!
    }
    expect(isTargetAtExit(sample, cur, 0)).toBe(true)
  })
})
