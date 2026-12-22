import { describe, expect, it } from 'vitest'
import {
  applyQuixoMove,
  canSelectCube,
  createInitialQuixoState,
  getAllLegalQuixoMoves,
  getLegalPushTargets,
  pickQuixoBotMove,
} from './rules'

describe('g18_kenar_kaydir (Quixo) rules', () => {
  it('allows selecting only border cubes that are empty or own symbol', () => {
    const state = createInitialQuixoState()
    // Center interior cell is forbidden
    expect(canSelectCube(state, 2, 2)).toBe(false)
    expect(canSelectCube(state, 1, 3)).toBe(false)
    // Border cells are legal when empty
    expect(canSelectCube(state, 0, 0)).toBe(true)
    expect(canSelectCube(state, 0, 2)).toBe(true)
    // Opponent cube on border is forbidden
    state.board[0][2] = 2
    expect(canSelectCube(state, 0, 2)).toBe(false)
    // Own cube on border is allowed
    state.board[0][3] = 1
    expect(canSelectCube(state, 0, 3)).toBe(true)
  })

  it('produces 2 push targets for corners and 3 for non-corner edges', () => {
    expect(getLegalPushTargets({ r: 0, c: 0 }).length).toBe(2)
    expect(getLegalPushTargets({ r: 0, c: 2 }).length).toBe(3)
    expect(getLegalPushTargets({ r: 2, c: 4 }).length).toBe(3)
  })

  it('slides cubes accurately when pushing from opposite end', () => {
    const state = createInitialQuixoState()
    state.board[0] = [0, 1, 2, 1, 2]
    // P1 picks (0, 0) and pushes from right end (0, 4)
    const next = applyQuixoMove(state, {
      from: { r: 0, c: 0 },
      to: { r: 0, c: 4 },
      side: 'right',
    })
    // Everything shifts left and new P1 cube enters at (0, 4)
    expect(next.board[0]).toEqual([1, 2, 1, 2, 1])
    expect(next.currentPlayer).toBe(2)
  })

  it('awards victory to opponent if mover completes opponent 5-in-a-row (even simultaneously)', () => {
    const state = createInitialQuixoState()
    // Row 0 has 4 P1s and row 1 has 4 P2s; sliding col 4 up completes BOTH row 0 for P1 AND row 1 for P2!
    state.board[0] = [1, 1, 1, 1, 0]
    state.board[1] = [2, 2, 2, 2, 1]
    state.board[2] = [0, 0, 0, 0, 2]
    state.currentPlayer = 1

    // P1 picks (0, 4) and pushes from bottom (4, 4) -> (1,4)=1 moves to (0,4) giving P1 row 0,
    // AND (2,4)=2 moves to (1,4) giving P2 row 1!
    const next = applyQuixoMove(state, {
      from: { r: 0, c: 4 },
      to: { r: 4, c: 4 },
      side: 'bottom',
    })
    expect(next.winner).toBe(2)
    expect(next.selfLoss).toBe(true)
  })

  it('generates all 44 opening moves and bot picks a legal move', () => {
    const state = createInitialQuixoState()
    // 4 corners * 2 + 12 edges * 3 = 8 + 36 = 44
    expect(getAllLegalQuixoMoves(state).length).toBe(44)
    const mv = pickQuixoBotMove(state, 'orta')
    expect(mv).not.toBeNull()
    const next = applyQuixoMove(state, mv!)
    expect(next.moveCount).toBe(1)
  })

  it('declares draw on 3-fold repetition of a non-blank slide', () => {
    const s = createInitialQuixoState()
    s.board = [
      [1, 2, 1, 2, 2],
      [2, 1, 2, 1, 1],
      [1, 2, 2, 1, 2],
      [2, 1, 1, 2, 1],
      [1, 2, 1, 2, 1],
    ]
    s.currentPlayer = 1
    // Pushing (0,0)=1 to right leaves row 0 as [2,1,2,1,1]
    const mv1 = { from: { r: 0, c: 0 }, to: { r: 0, c: 4 }, side: 'right' as const }
    const mv2 = { from: { r: 0, c: 0 }, to: { r: 0, c: 4 }, side: 'right' as const }
    // Even simpler: repeat an identical board count=2 then trigger count=3 directly
    const after1 = applyQuixoMove(s, mv1)
    const after2 = applyQuixoMove(after1, mv2)
    expect(after1.winner).toBeNull()
    expect(after2.winner).toBeNull()

    const preRepeat = {
      ...s,
      positionCounts: {
        [`${after1.board.map((r) => r.join('')).join('')}:2`]: 2,
      },
    }
    const drawState = applyQuixoMove(preRepeat, mv1)
    expect(drawState.winner).toBe('draw')
    expect(drawState.drawReason).toBe('repetition')
  })

  it('declares draw at move limit and zor bot scores draw safely without Infinity trap', () => {
    const s = createInitialQuixoState()
    s.moveCount = 99
    const drawn = applyQuixoMove(s, { from: { r: 0, c: 0 }, to: { r: 0, c: 4 }, side: 'right' })
    expect(drawn.winner).toBe('draw')
    expect(drawn.drawReason).toBe('move-limit')

    const mv = pickQuixoBotMove(s, 'zor')
    expect(mv).not.toBeNull()
    const next = applyQuixoMove(s, mv!)
    expect(next.winner).toBe('draw')
  })
})
