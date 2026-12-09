import { describe, expect, it } from 'vitest'
import {
  applyMove,
  chooseBotMove,
  createInitialState,
  getConflictingOpponentCells,
  isValidMove,
  toIndex,
} from './rules'
import type { QuantikPiece, QuantikState } from './rules'

describe('g16_dort_sekil (Dört Şekil / Quantik)', () => {
  it('places valid shape, decrements inventory, and switches player', () => {
    const s0 = createInitialState()
    const s1 = applyMove(s0, toIndex(0, 0), 'sphere')
    expect(s1.board[toIndex(0, 0)]).toEqual({ owner: 1, shape: 'sphere' })
    expect(s1.inventory[1].sphere).toBe(1)
    expect(s1.currentPlayer).toBe(2)
  })

  it('forbids opponent same shape in same row, column, or 2x2 zone and reports conflict cells', () => {
    const s0 = createInitialState()
    const s1 = applyMove(s0, toIndex(0, 0), 'sphere') // P1 places sphere at (0,0)

    // P2 cannot place sphere in row 0, col 0, or zone 0 (e.g. (1,1))
    expect(isValidMove(s1, toIndex(0, 3), 'sphere')).toBe(false)
    expect(isValidMove(s1, toIndex(3, 0), 'sphere')).toBe(false)
    expect(isValidMove(s1, toIndex(1, 1), 'sphere')).toBe(false)
    expect(getConflictingOpponentCells(s1.board, toIndex(1, 1), 2, 'sphere')).toEqual([toIndex(0, 0)])

    // Invalid move does not mutate/change state
    expect(applyMove(s1, toIndex(1, 1), 'sphere')).toBe(s1)

    // P2 CAN place sphere in (2, 2) (different row, col, zone)
    expect(isValidMove(s1, toIndex(2, 2), 'sphere')).toBe(true)

    // Own same shape IS allowed in same row/col/zone
    const s2 = applyMove(s1, toIndex(2, 2), 'cube') // P2 places cube
    expect(isValidMove(s2, toIndex(0, 1), 'sphere')).toBe(true) // P1's second sphere in same row/zone!
  })

  it('detects win when 4 different shapes complete a row, column, or 2x2 zone regardless of color', () => {
    let s = createInitialState()
    // Build Zone 0 (0,0), (0,1), (1,0), (1,1) with mixed colors
    s = applyMove(s, toIndex(0, 0), 'sphere') // P1
    s = applyMove(s, toIndex(0, 1), 'cylinder') // P2
    s = applyMove(s, toIndex(1, 0), 'cube') // P1
    s = applyMove(s, toIndex(1, 1), 'cone') // P2 completes all 4 shapes in Zone 0!
    expect(s.winner).toBe(2)
    expect(s.winReason).toBe('fourShapes')
    expect(s.winningGroup).toEqual([toIndex(0, 0), toIndex(0, 1), toIndex(1, 0), toIndex(1, 1)])
  })

  it('detects win by leaving opponent with zero legal moves', () => {
    // Construct state where P2 only has 1 'sphere' left, and P1 places a 'sphere' such that
    // the ONLY remaining empty cell (3,3) is now in the same row as P1's sphere -> P2 has 0 legal moves!
    const board: (QuantikPiece | null)[] = Array<QuantikPiece | null>(16).fill(null)
    // Fill all cells except (3,0) and (3,3) with cubes/cylinders (avoiding any 4-different-shape group)
    for (let i = 0; i < 16; i++) {
      if (i === toIndex(3, 0) || i === toIndex(3, 3)) continue
      board[i] = { owner: (i % 2 === 0 ? 1 : 2), shape: i < 8 ? 'cube' : 'cylinder' }
    }
    const state: QuantikState = {
      board,
      inventory: {
        1: { sphere: 1, cylinder: 0, cube: 0, cone: 0 },
        2: { sphere: 1, cylinder: 0, cube: 0, cone: 0 },
      },
      currentPlayer: 1,
      winner: null,
      winReason: null,
      winningGroup: [],
      lastMove: null,
      moveCount: 14,
    }

    const next = applyMove(state, toIndex(3, 0), 'sphere')
    expect(next.winner).toBe(1)
    expect(next.winReason).toBe('noMoves')
  })

  it('bot finds immediate winning move and returns legal move', () => {
    let s = createInitialState()
    s = applyMove(s, toIndex(0, 0), 'sphere') // P1
    s = applyMove(s, toIndex(0, 1), 'cylinder') // P2
    s = applyMove(s, toIndex(0, 2), 'cube') // P1
    // Now P2 can win immediately by placing 'cone' at (0, 3)!
    const move = chooseBotMove(s)
    expect(move).toEqual({ index: toIndex(0, 3), shape: 'cone' })
    expect(isValidMove(s, move!.index, move!.shape)).toBe(true)
  })
})
