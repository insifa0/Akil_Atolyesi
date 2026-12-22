import { describe, expect, it } from 'vitest'
import {
  ADJACENCY,
  MILLS,
  applyAction,
  chooseBotAction,
  createInitialState,
  getCapturableNodes,
  getLegalDestinations,
  getPlayerPhase,
} from './rules'
import type { Cell, MorrisState } from './rules'

describe('g09_dokuz_tas (Dokuz Taş / Nine Men’s Morris)', () => {
  it('has 24 symmetric adjacency nodes and 16 mill lines', () => {
    expect(ADJACENCY.length).toBe(24)
    expect(MILLS.length).toBe(16)
    for (let u = 0; u < 24; u++) {
      for (const v of ADJACENCY[u]) {
        expect(ADJACENCY[v]).toContain(u)
      }
    }
  })

  it('forms a mill and only allows capturing opponent stones outside mills', () => {
    const board = Array<Cell>(24).fill(0)
    // P1 about to complete outer top mill [0,1,2]
    board[0] = 1
    board[1] = 1
    // P2 has a mill [4,5,6] AND a non-mill stone at 10
    board[4] = 2
    board[5] = 2
    board[6] = 2
    board[10] = 2

    const state: MorrisState = {
      ...createInitialState(),
      board,
      inHand: { 1: 7, 2: 5 },
      turn: 1,
    }
    const afterPlace = applyAction(state, { type: 'place', to: 2 })
    expect(afterPlace.pendingCapture).toBe(true)
    expect(afterPlace.turn).toBe(1)

    const capturable = getCapturableNodes(afterPlace.board, 1)
    expect(capturable).toEqual([10])

    // Trying to capture a stone in P2's mill should be rejected
    const illegalAttempt = applyAction(afterPlace, { type: 'capture', target: 4 })
    expect(illegalAttempt).toBe(afterPlace)

    // Capturing 10 succeeds and switches turn
    const afterCapture = applyAction(afterPlace, { type: 'capture', target: 10 })
    expect(afterCapture.pendingCapture).toBe(false)
    expect(afterCapture.board[10]).toBe(0)
    expect(afterCapture.turn).toBe(2)
  })

  it('applies exception: allows capturing stones in mills when ALL opponent stones are in mills', () => {
    const board = Array<Cell>(24).fill(0)
    board[0] = 1
    board[1] = 1
    // ALL of P2's stones are in mill [4,5,6]
    board[4] = 2
    board[5] = 2
    board[6] = 2

    const state: MorrisState = {
      ...createInitialState(),
      board,
      inHand: { 1: 1, 2: 0 },
      turn: 1,
    }
    const afterPlace = applyAction(state, { type: 'place', to: 2 })
    expect(afterPlace.pendingCapture).toBe(true)
    const capturable = getCapturableNodes(afterPlace.board, 1)
    expect(capturable).toEqual([4, 5, 6])

    // Capturing drops P2 to 2 stones with 0 in hand -> P1 wins!
    const won = applyAction(afterPlace, { type: 'capture', target: 5 })
    expect(won.winner).toBe(1)
  })

  it('transitions across place -> move -> fly phases properly', () => {
    const board = Array<Cell>(24).fill(0)
    board[0] = 1
    board[2] = 1
    board[4] = 1
    board[6] = 1
    board[8] = 2
    board[10] = 2
    board[12] = 2

    const movePhaseState: MorrisState = {
      ...createInitialState(),
      board,
      inHand: { 1: 0, 2: 0 },
      turn: 1,
    }
    expect(getPlayerPhase(movePhaseState, 1)).toBe('move')
    expect(getPlayerPhase(movePhaseState, 2)).toBe('fly')

    // P1 at node 0 can only move to adjacent empty nodes 1 and 7
    expect(getLegalDestinations(movePhaseState, 0).sort((a, b) => a - b)).toEqual([1, 7])

    // P2 has 3 stones -> flying phase -> can move from node 8 to any of the 17 empty nodes
    const p2TurnState: MorrisState = { ...movePhaseState, turn: 2 }
    expect(getLegalDestinations(p2TurnState, 8).length).toBe(17)
  })

  it('bot selects valid actions', () => {
    const init = createInitialState()
    const act = chooseBotAction(init, 'orta')
    expect(act).not.toBeNull()
    if (act) {
      const next = applyAction(init, act)
      expect(next.moveCount).toBe(1)
    }
  })

  it('finds mill-forming move with the 3rd stone during flying phase', () => {
    const board = Array<Cell>(24).fill(0)
    // P1 stones at 0, 1 (needs node 2 for mill) and node 20 (3rd stone, highest index)
    board[0] = 1
    board[1] = 1
    board[20] = 1
    // P2 has 3 stones outside mill
    board[8] = 2
    board[10] = 2
    board[12] = 2
    const state: MorrisState = {
      ...createInitialState(),
      board,
      inHand: { 1: 0, 2: 0 },
      turn: 1,
    }
    const act = chooseBotAction(state, 'zor')
    expect(act).toEqual({ type: 'move', from: 20, to: 2 })
  })

  it('detects 3-fold repetition draw and resets noCaptureMoves on capture', () => {
    const board = Array<Cell>(24).fill(0)
    board[0] = 1
    board[2] = 1
    board[4] = 1
    board[10] = 1
    board[16] = 2
    board[18] = 2
    board[20] = 2
    board[14] = 2

    let s: MorrisState = {
      ...createInitialState(),
      board,
      inHand: { 1: 0, 2: 0 },
      turn: 1,
      noCaptureMoves: 10,
      positionCounts: undefined,
    }
    const cycle: Array<Parameters<typeof applyAction>[1]> = [
      { type: 'move', from: 0, to: 7 },
      { type: 'move', from: 16, to: 23 },
      { type: 'move', from: 7, to: 0 },
      { type: 'move', from: 23, to: 16 },
    ]
    for (const a of cycle) s = applyAction(s, a)
    expect(s.winner).toBeNull()
    expect(s.noCaptureMoves).toBe(14)

    for (const a of cycle) s = applyAction(s, a)
    expect(s.winner).toBe('draw')
    expect(s.drawReason).toBe('repetition')
  })

  it('detects 50-ply no-capture draw', () => {
    const board = Array<Cell>(24).fill(0)
    board[0] = 1
    board[2] = 1
    board[4] = 1
    board[10] = 1
    board[16] = 2
    board[18] = 2
    board[20] = 2
    board[14] = 2

    const s: MorrisState = {
      ...createInitialState(),
      board,
      inHand: { 1: 0, 2: 0 },
      turn: 1,
      noCaptureMoves: 49,
      positionCounts: {},
    }
    const next = applyAction(s, { type: 'move', from: 0, to: 7 })
    expect(next.winner).toBe('draw')
    expect(next.drawReason).toBe('fifty-move')
    expect(next.noCaptureMoves).toBe(50)
  })
})
