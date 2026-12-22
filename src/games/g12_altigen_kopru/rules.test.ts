import { describe, expect, it } from 'vitest'
import {
  HEX_BOARD_SIZE,
  applyHexAction,
  canSwap,
  createInitialHexState,
  findWinningPath,
  pickHexBotAction,
  shortestConnectionDistance,
} from './rules'

describe('g12_altigen_kopru (Hex) rules', () => {
  it('initializes an empty 9x9 board with Player 1 to move', () => {
    const state = createInitialHexState()
    expect(state.size).toBe(HEX_BOARD_SIZE)
    expect(state.board.length).toBe(9)
    expect(state.board[0].length).toBe(9)
    expect(state.currentPlayer).toBe(1)
    expect(canSwap(state)).toBe(false)
  })

  it('supports Swap (Pie Rule) exclusively on Player 2 first turn', () => {
    let state = createInitialHexState()
    state = applyHexAction(state, { type: 'place', r: 2, c: 5 })
    expect(state.currentPlayer).toBe(2)
    expect(canSwap(state)).toBe(true)

    const swapped = applyHexAction(state, { type: 'swap' })
    expect(swapped.swapped).toBe(true)
    expect(swapped.board[2][5]).toBe(0)
    expect(swapped.board[5][2]).toBe(2) // Mirrored across diagonal
    expect(swapped.currentPlayer).toBe(1)
    expect(canSwap(swapped)).toBe(false)
  })

  it('detects Player 1 top-to-bottom winning path via BFS', () => {
    let state = createInitialHexState()
    for (let r = 0; r < 9; r++) {
      state = applyHexAction(state, { type: 'place', r, c: 4 })
      if (r < 8) {
        state = applyHexAction(state, { type: 'place', r, c: 0 })
      }
    }
    expect(state.winner).toBe(1)
    expect(state.winningPath.length).toBe(9)
    expect(state.winningPath[0].r).toBe(0)
    expect(state.winningPath[state.winningPath.length - 1].r).toBe(8)
  })

  it('detects Player 2 left-to-right diagonal-hex winning chain', () => {
    const state = createInitialHexState()
    // Build a jagged hex path from c=0 to c=8 using valid hex neighbors
    const coords = [
      { r: 4, c: 0 },
      { r: 4, c: 1 },
      { r: 3, c: 2 }, // (-1, +1) neighbor of (4, 1)
      { r: 3, c: 3 },
      { r: 3, c: 4 },
      { r: 2, c: 5 }, // (-1, +1) neighbor of (3, 4)
      { r: 2, c: 6 },
      { r: 2, c: 7 },
      { r: 2, c: 8 },
    ]
    for (const { r, c } of coords) {
      state.board[r][c] = 2
    }
    const path = findWinningPath(state.board, 2)
    expect(path.length).toBe(9)
    expect(shortestConnectionDistance(state.board, 2)).toBe(0)
  })

  it('bot blocks immediate opponent win and plays legal moves', () => {
    const state = createInitialHexState()
    // P1 is 1 stone away from winning down column 3 (missing r=4, c=3)
    for (let r = 0; r < 9; r++) {
      if (r !== 4) state.board[r][3] = 1
    }
    state.currentPlayer = 2
    state.moveCount = 16
    const action = pickHexBotAction(state, 'zor')
    expect(action).toEqual({ type: 'place', r: 4, c: 3 })
  })

  it('takes immediate winning move on kolay and orta difficulties', () => {
    const state = createInitialHexState()
    for (let r = 0; r < 9; r++) {
      if (r !== 4) state.board[r][3] = 1
    }
    state.currentPlayer = 1
    state.moveCount = 16
    expect(pickHexBotAction(state, 'kolay')).toEqual({ type: 'place', r: 4, c: 3 })
    expect(pickHexBotAction(state, 'orta')).toEqual({ type: 'place', r: 4, c: 3 })
  })
})
