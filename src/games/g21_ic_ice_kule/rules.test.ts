import { describe, expect, it } from 'vitest'
import {
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalMoves,
  getTopPiece,
  validateMove,
} from './rules'
import type { GobbletState } from './rules'

describe('İç İçe Kule (g21_ic_ice_kule / Gobblet) rules', () => {
  it('starts with 3 nested stacks of [1,2,3,4] per player and empty 4x4 board', () => {
    const s = createInitialState()
    expect(s.reserves.p1).toEqual([
      [1, 2, 3, 4],
      [1, 2, 3, 4],
      [1, 2, 3, 4],
    ])
    expect(s.reserves.p2).toHaveLength(3)
    expect(getLegalMoves(s)).toHaveLength(16) // deduplicated top size 4 on 16 empty cells
  })

  it('forbids gobbling from external reserve unless opponent has 3-in-a-row on that line', () => {
    let s = createInitialState()
    // P1 puts size 4 at (0,0), P2 puts size 4 at (1,0), P1 puts size 3 at (0,1)...
    s.board[0][0] = [{ owner: 'p2', size: 2 }]
    s.turn = 'p1'

    // Only 1 opponent piece on row 0 -> gobbling from reserve is FORBIDDEN
    expect(
      validateMove(s, {
        from: { kind: 'reserve', stackIndex: 0 },
        to: { r: 0, c: 0 },
      }).ok,
    ).toBe(false)

    // Add 2 more opponent pieces to row 0 -> now 3 opponent pieces in row 0 -> ALLOWED!
    s.board[0][1] = [{ owner: 'p2', size: 1 }]
    s.board[0][2] = [{ owner: 'p2', size: 1 }]
    expect(
      validateMove(s, {
        from: { kind: 'reserve', stackIndex: 0 },
        to: { r: 0, c: 0 },
      }).ok,
    ).toBe(true)
  })

  it('allows moving a board piece onto any strictly smaller piece (own or opponent)', () => {
    const s = createInitialState()
    s.board[0][0] = [{ owner: 'p1', size: 4 }]
    s.board[1][1] = [{ owner: 'p2', size: 2 }]
    s.board[2][2] = [{ owner: 'p1', size: 4 }]

    // Size 4 can gobble size 2
    expect(
      validateMove(s, { from: { kind: 'board', r: 0, c: 0 }, to: { r: 1, c: 1 } }).ok,
    ).toBe(true)
    // Size 4 CANNOT gobble equal size 4
    expect(
      validateMove(s, { from: { kind: 'board', r: 0, c: 0 }, to: { r: 2, c: 2 } }).ok,
    ).toBe(false)

    const next = applyMove(s, { from: { kind: 'board', r: 0, c: 0 }, to: { r: 1, c: 1 } })
    expect(next.board[1][1]).toHaveLength(2)
    expect(getTopPiece(next.board, 1, 1)).toEqual({ owner: 'p1', size: 4 })
  })

  it('immediately detects opponent 4-in-a-row uncovered when lifting a piece', () => {
    const s: GobbletState = createInitialState()
    // Row 0 has 3 visible p2 pieces and 1 hidden p2 piece under a p1 size-4 piece!
    s.board[0][0] = [{ owner: 'p2', size: 2 }]
    s.board[0][1] = [{ owner: 'p2', size: 2 }]
    s.board[0][2] = [{ owner: 'p2', size: 2 }]
    s.board[0][3] = [
      { owner: 'p2', size: 2 },
      { owner: 'p1', size: 4 },
    ]
    // Even if p1 has 3 in row 3 and tries to complete row 3 by lifting (0,3) -> (3,3), p2 wins by uncover!
    s.board[3][0] = [{ owner: 'p1', size: 3 }]
    s.board[3][1] = [{ owner: 'p1', size: 3 }]
    s.board[3][2] = [{ owner: 'p1', size: 3 }]

    const next = applyMove(s, { from: { kind: 'board', r: 0, c: 3 }, to: { r: 3, c: 3 } })
    expect(next.winner).toBe('p2')
    expect(next.revealedWinByLift).toBe(true)
  })

  it('allows saving an uncovered opponent 4-in-a-row by gobbling another piece on that line', () => {
    const s = createInitialState()
    s.board[0][0] = [{ owner: 'p2', size: 2 }]
    s.board[0][1] = [{ owner: 'p2', size: 2 }]
    s.board[0][2] = [{ owner: 'p2', size: 2 }]
    s.board[0][3] = [
      { owner: 'p2', size: 2 },
      { owner: 'p1', size: 4 },
    ]

    // Lifting (0,3) uncovers p2 at (0,3), but placing onto (0,0) immediately breaks row 0!
    const next = applyMove(s, { from: { kind: 'board', r: 0, c: 3 }, to: { r: 0, c: 0 } })
    expect(next.winner).toBeNull()
    expect(next.revealedWinByLift).toBe(false)
  })

  it('bot returns legal moves and takes immediate wins', () => {
    const s = createInitialState()
    s.board[2][0] = [{ owner: 'p2', size: 3 }]
    s.board[2][1] = [{ owner: 'p2', size: 3 }]
    s.board[2][2] = [{ owner: 'p2', size: 3 }]
    s.turn = 'p2'

    const m = chooseBotMove(s, 'orta')
    expect(m).not.toBeNull()
    if (m) {
      expect(m.to).toEqual({ r: 2, c: 3 })
      const next = applyMove(s, m)
      expect(next.winner).toBe('p2')
    }
  })
})
