import { describe, expect, it } from 'vitest'
import {
  CELL_COUNT,
  applyMove,
  chooseBotMove,
  countDiscs,
  createInitialState,
  getFlips,
  getValidMoves,
  toIndex,
} from './rules'
import type { Cell, ReversiState } from './rules'

describe('g08_cift_yuz (Çift Yüz / Reversi)', () => {
  it('initializes with 4 center discs and 4 legal opening moves', () => {
    const s0 = createInitialState()
    const counts = countDiscs(s0.board)
    expect(counts.p1).toBe(2)
    expect(counts.p2).toBe(2)

    const moves = getValidMoves(s0.board, 1)
    expect(moves.sort((a, b) => a - b)).toEqual([
      toIndex(2, 3),
      toIndex(3, 2),
      toIndex(4, 5),
      toIndex(5, 4),
    ])
  })

  it('flips multiple lines simultaneously and updates score', () => {
    const board = Array<Cell>(CELL_COUNT).fill(0)
    // Set up multi-axis flip when P1 plays at (3,3):
    // Horizontal right: (3,4)=2, (3,5)=1
    // Vertical down: (4,3)=2, (5,3)=1
    // Diagonal down-right: (4,4)=2, (5,5)=1
    board[toIndex(3, 4)] = 2
    board[toIndex(3, 5)] = 1
    board[toIndex(4, 3)] = 2
    board[toIndex(5, 3)] = 1
    board[toIndex(4, 4)] = 2
    board[toIndex(5, 5)] = 1
    // Give P2 a legal move afterwards so game continues
    board[toIndex(2, 5)] = 2
    board[toIndex(4, 5)] = 1

    const state: ReversiState = {
      board,
      currentPlayer: 1,
      winner: null,
      lastMove: null,
      lastFlipped: [],
      lastPassBy: null,
      moveCount: 8,
    }

    const flips = getFlips(board, toIndex(3, 3), 1)
    expect(flips).toHaveLength(3)

    const next = applyMove(state, toIndex(3, 3))
    expect(next.board[toIndex(3, 4)]).toBe(1)
    expect(next.board[toIndex(4, 3)]).toBe(1)
    expect(next.board[toIndex(4, 4)]).toBe(1)
    expect(next.lastFlipped).toHaveLength(3)
  })

  it('does not change state on invalid move', () => {
    const s0 = createInitialState()
    expect(applyMove(s0, toIndex(0, 0))).toBe(s0)
    expect(applyMove(s0, toIndex(3, 3))).toBe(s0) // occupied
    expect(applyMove(s0, -5)).toBe(s0)
  })

  it('automatically passes when opponent has no legal moves and ends when neither does', () => {
    // Board where P1 plays (0,2), flips (0,1), leaving P2 with a disc at (2,0) that has no moves,
    // while P1 still has a legal move at (3,0).
    const board = Array<Cell>(CELL_COUNT).fill(0)
    board[toIndex(0, 0)] = 1
    board[toIndex(0, 1)] = 2
    // Separate cluster: P1 at (1,0), P2 at (2,0) -> P1 can capture at (3,0), P2 has no capture anywhere
    board[toIndex(1, 0)] = 1
    board[toIndex(2, 0)] = 2

    const state: ReversiState = {
      board,
      currentPlayer: 1,
      winner: null,
      lastMove: null,
      lastFlipped: [],
      lastPassBy: null,
      moveCount: 4,
    }

    const afterPass = applyMove(state, toIndex(0, 2))
    expect(afterPass.winner).toBeNull()
    expect(afterPass.currentPlayer).toBe(1)
    expect(afterPass.lastPassBy).toBe(2)

    // Now P1 plays (3,0), wiping out P2 -> neither player has moves -> P1 wins!
    const finished = applyMove(afterPass, toIndex(3, 0))
    expect(finished.winner).toBe(1)
  })

  it('positional alpha-beta bot prefers available corner and returns legal move', () => {
    const board = Array<Cell>(CELL_COUNT).fill(0)
    // Corner (0,0) is legal for P2: (0,1)=1, (0,2)=2
    board[toIndex(0, 1)] = 1
    board[toIndex(0, 2)] = 2
    // Another mediocre legal move at (4,4): (4,3)=1, (4,2)=2
    board[toIndex(4, 3)] = 1
    board[toIndex(4, 2)] = 2

    const state: ReversiState = {
      board,
      currentPlayer: 2,
      winner: null,
      lastMove: null,
      lastFlipped: [],
      lastPassBy: null,
      moveCount: 4,
    }

    const move = chooseBotMove(state, 3)
    expect(move).toBe(toIndex(0, 0))
    expect(getValidMoves(state.board, 2)).toContain(move)
  })
})
