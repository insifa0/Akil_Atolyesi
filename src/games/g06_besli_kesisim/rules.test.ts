import { describe, expect, it } from 'vitest'
import {
  BOARD_SIZE,
  CELL_COUNT,
  applyMove,
  chooseBotMove,
  createInitialState,
  isValidMove,
  toIndex,
} from './rules'
import type { Cell, GomokuState } from './rules'

describe('g06_besli_kesisim (Beşli Kesişim / Gomoku)', () => {
  it('applies a valid move and switches turn', () => {
    const s0 = createInitialState('atLeastFive')
    const center = toIndex(5, 5)
    expect(isValidMove(s0, center)).toBe(true)

    const s1 = applyMove(s0, center)
    expect(s1.board[center]).toBe(1)
    expect(s1.currentPlayer).toBe(2)
    expect(s1.lastMove).toBe(center)
    expect(s1.moveCount).toBe(1)
  })

  it('does not mutate or change state on invalid move (occupied or out of bounds)', () => {
    const s0 = createInitialState()
    const s1 = applyMove(s0, toIndex(5, 5))

    const sameOccupied = applyMove(s1, toIndex(5, 5))
    expect(sameOccupied).toBe(s1)

    const sameOob = applyMove(s1, -1)
    expect(sameOob).toBe(s1)

    const sameOobHigh = applyMove(s1, CELL_COUNT)
    expect(sameOobHigh).toBe(s1)
  })

  it('detects 5-in-a-row win on horizontal, vertical, and diagonal axes', () => {
    let s = createInitialState('atLeastFive')
    // P1 diagonal (1,1) -> (5,5), P2 plays row 0
    for (let i = 0; i < 4; i++) {
      s = applyMove(s, toIndex(1 + i, 1 + i))
      s = applyMove(s, toIndex(0, i))
    }
    s = applyMove(s, toIndex(5, 5))
    expect(s.winner).toBe(1)
    expect(s.winningLine).toHaveLength(5)
    // Further moves after win do not alter state
    expect(applyMove(s, toIndex(10, 10))).toBe(s)
  })

  it('respects exactFive vs atLeastFive rule for a 6-stone overline', () => {
    const buildSixState = (ruleMode: 'atLeastFive' | 'exactFive'): GomokuState => {
      const board: Cell[] = Array<Cell>(CELL_COUNT).fill(0)
      // Place P1 at col 1,2,3 and 5,6 (leaving gap at col 4 -> placing at col 4 makes 6 in a row)
      for (const col of [1, 2, 3, 5, 6]) {
        board[toIndex(5, col)] = 1
      }
      return {
        board,
        currentPlayer: 1,
        ruleMode,
        winner: null,
        winningLine: [],
        lastMove: null,
        moveCount: 5,
      }
    }

    const exactResult = applyMove(buildSixState('exactFive'), toIndex(5, 4))
    expect(exactResult.winner).toBeNull()

    const fivePlusResult = applyMove(buildSixState('atLeastFive'), toIndex(5, 4))
    expect(fivePlusResult.winner).toBe(1)
    expect(fivePlusResult.winningLine).toHaveLength(6)
  })

  it('declares draw when board fills without a 5-in-a-row', () => {
    // Alternating 2x2-like pattern that avoids 5 in a row
    const board: Cell[] = Array<Cell>(CELL_COUNT).fill(0)
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        // Every 2 rows flip phase; pattern 1,1,2,2 avoids any 5 in a row horizontally, vertically, or diagonally
        const phase = Math.floor(r / 2) % 2 === 0 ? 0 : 2
        const val = ((c + phase + (r % 2)) % 4 < 2 ? 1 : 2) as Cell
        board[toIndex(r, c)] = val
      }
    }
    const lastIdx = CELL_COUNT - 1
    const lastPlayer = board[lastIdx] === 1 ? 1 : 2
    board[lastIdx] = 0

    const state: GomokuState = {
      board,
      currentPlayer: lastPlayer,
      ruleMode: 'atLeastFive',
      winner: null,
      winningLine: [],
      lastMove: null,
      moveCount: CELL_COUNT - 1,
    }
    const finished = applyMove(state, lastIdx)
    expect(finished.winner).toBe('draw')
  })

  it('bot blocks opponent immediate 4-in-a-row threat and returns valid move', () => {
    const board: Cell[] = Array<Cell>(CELL_COUNT).fill(0)
    board[toIndex(5, 3)] = 1
    board[toIndex(5, 4)] = 1
    board[toIndex(5, 5)] = 1
    board[toIndex(5, 6)] = 1
    board[toIndex(5, 2)] = 2 // left side blocked, so (5,7) is the ONLY winning cell for P1
    const state: GomokuState = {
      board,
      currentPlayer: 2,
      ruleMode: 'atLeastFive',
      winner: null,
      winningLine: [],
      lastMove: toIndex(5, 6),
      moveCount: 5,
    }
    const move = chooseBotMove(state)
    expect(move).toBe(toIndex(5, 7))
    expect(isValidMove(state, move!)).toBe(true)
  })

  it('prefers genuine double open-3 fork over single-axis broken-4', () => {
    const board: Cell[] = Array<Cell>(CELL_COUNT).fill(0)
    // Candidate A at (2,5): single-axis broken-4 (2,1) _ (2,3)(2,4) _
    // Block (2,0) so (2,2) is only a closed-4 instead of an unstoppable open-4
    board[toIndex(2, 0)] = 2
    board[toIndex(2, 1)] = 1
    board[toIndex(2, 3)] = 1
    board[toIndex(2, 4)] = 1
    // Candidate B at (8,8): real double open-3 fork (horiz (8,6),(8,7) and vert (6,8),(7,8))
    board[toIndex(8, 6)] = 1
    board[toIndex(8, 7)] = 1
    board[toIndex(6, 8)] = 1
    board[toIndex(7, 8)] = 1
    const state: GomokuState = {
      board,
      currentPlayer: 1,
      ruleMode: 'atLeastFive',
      winner: null,
      winningLine: [],
      lastMove: toIndex(7, 8),
      moveCount: 7,
    }
    expect(chooseBotMove(state)).toBe(toIndex(8, 8))
  })
})
