import { describe, expect, it } from 'vitest'
import {
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalMoves,
  previewMove,
} from './rules'
import type { OrbitState } from './rules'

describe('Yörünge Yığını (g04_yorunge_yigini) rules', () => {
  it('initializes 12 pits with 24 disks (6 per color) and 6 legal moves for p1', () => {
    const state = createInitialState()
    expect(state.pits).toHaveLength(12)
    expect(state.pits.every((p) => p.length === 2)).toBe(true)

    const counts = [0, 0, 0, 0]
    for (const pit of state.pits) {
      for (const d of pit) counts[d]++
    }
    expect(counts).toEqual([6, 6, 6, 6])
    expect(getLegalMoves(state)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('sows disks bottom-to-top to the right and preserves order', () => {
    const state = createInitialState()
    // Pit 0 has [0, 1]; pit 1 has [2, 3]; pit 2 has [1, 2]
    const next = applyMove(state, 0)
    expect(next.pits[0]).toEqual([])
    expect(next.pits[1]).toEqual([2, 3, 0])
    expect(next.pits[2]).toEqual([1, 2, 1])
    expect(next.scores.p1).toBe(0)
    expect(next.turn).toBe('p2')
  })

  it('captures matching top disks when last dropped disk matches disk below it', () => {
    const state = createInitialState()
    // Pit 2 has [1, 2]; pit 3 has [3, 0]; pit 4 has [0, 2]
    // Dropping pit 2 -> 1 lands on pit 3, 2 lands on pit 4 ([0, 2, 2]) -> captures both 2s!
    const preview = previewMove(state, 2)
    expect(preview).not.toBeNull()
    expect(preview?.landingPit).toBe(4)
    expect(preview?.willCapture).toBe(2)
    expect(preview?.captureColor).toBe(2)

    const next = applyMove(state, 2)
    expect(next.pits[2]).toEqual([])
    expect(next.pits[3]).toEqual([3, 0, 1])
    expect(next.pits[4]).toEqual([0])
    expect(next.scores.p1).toBe(2)
    expect(next.lastMove?.captured).toBe(2)
  })

  it('captures 3+ consecutive matching disks on top of landing pit', () => {
    const custom: OrbitState = {
      pits: [[3], [3, 3], [], [], [], [], [0], [], [], [], [], []],
      turn: 'p1',
      scores: { p1: 0, p2: 0 },
      capturedDisks: { p1: [], p2: [] },
      winner: null,
      lastMove: null,
      turnsSinceCapture: 0,
      moveCount: 0,
    }
    const next = applyMove(custom, 0)
    expect(next.pits[1]).toEqual([])
    expect(next.scores.p1).toBe(3)
    // Only a single disk (color 0) remains -> no pair left -> game ends immediately
    expect(next.winner).toBe('p1')
  })

  it('rejects opponent pit or empty pit moves', () => {
    const state = createInitialState()
    expect(applyMove(state, 6)).toBe(state)
    const after0 = applyMove(state, 0)
    expect(applyMove(after0, 0)).toBe(after0)
  })

  it('bot always selects a legal move across all difficulties', () => {
    const state = createInitialState()
    for (const diff of ['kolay', 'orta', 'zor'] as const) {
      const m = chooseBotMove(state, diff)
      expect(m).not.toBeNull()
      expect(getLegalMoves(state)).toContain(m)
    }
  })

  it('wraps sowing around from pit 11 to pit 0', () => {
    const custom: OrbitState = {
      pits: [[], [], [], [], [], [], [], [], [], [], [], [0, 1, 2]],
      turn: 'p2',
      scores: { p1: 0, p2: 0 },
      capturedDisks: { p1: [], p2: [] },
      winner: null,
      lastMove: null,
      turnsSinceCapture: 0,
      moveCount: 0,
    }
    const next = applyMove(custom, 11)
    expect(next.pits[11]).toEqual([])
    expect(next.pits[0]).toEqual([0])
    expect(next.pits[1]).toEqual([1])
    expect(next.pits[2]).toEqual([2])
    expect(next.lastMove?.path).toEqual([0, 1, 2])
    expect(next.lastMove?.landingPit).toBe(2)
  })

  it('ends when next player has no moves and awards p2 win or draw properly', () => {
    // p1 plays last disk from pit 0 onto pit 6 -> wait, p2 has no disks!
    const p2WinState: OrbitState = {
      pits: [[0], [], [], [], [], [], [], [], [], [], [], []],
      turn: 'p1',
      scores: { p1: 2, p2: 5 },
      capturedDisks: { p1: [], p2: [] },
      winner: null,
      lastMove: null,
      turnsSinceCapture: 0,
      moveCount: 10,
    }
    const p2Win = applyMove(p2WinState, 0)
    expect(p2Win.winner).toBe('p2')
    // Post-game lock
    expect(applyMove(p2Win, 1)).toBe(p2Win)

    const drawState: OrbitState = {
      pits: [[0], [], [], [], [], [], [1], [], [], [], [], []],
      turn: 'p1',
      scores: { p1: 4, p2: 4 },
      capturedDisks: { p1: [], p2: [] },
      winner: null,
      lastMove: null,
      turnsSinceCapture: 0,
      moveCount: 12,
    }
    const drawEnd = applyMove(drawState, 0)
    expect(drawEnd.winner).toBe('draw')
    expect(applyMove(drawEnd, 6)).toBe(drawEnd)
  })

  it('triggers 40-turn no-capture stalemate and resets counter on capture', () => {
    const nearStale: OrbitState = {
      pits: [[0], [1], [], [], [], [], [0], [1], [], [], [], []],
      turn: 'p1',
      scores: { p1: 3, p2: 3 },
      capturedDisks: { p1: [], p2: [] },
      winner: null,
      lastMove: null,
      turnsSinceCapture: 39,
      moveCount: 40,
    }
    // Non-capture move reaches 40 -> draw
    const staleEnd = applyMove(nearStale, 0)
    expect(staleEnd.turnsSinceCapture).toBe(40)
    expect(staleEnd.winner).toBe('draw')

    // Capture move resets counter to 0 and continues game
    const captureResetState: OrbitState = {
      pits: [[0], [0], [], [], [], [], [1], [1], [], [], [], []],
      turn: 'p1',
      scores: { p1: 3, p2: 3 },
      capturedDisks: { p1: [], p2: [] },
      winner: null,
      lastMove: null,
      turnsSinceCapture: 39,
      moveCount: 40,
    }
    const afterCapture = applyMove(captureResetState, 0)
    expect(afterCapture.lastMove?.captured).toBe(2)
    expect(afterCapture.turnsSinceCapture).toBe(0)
    expect(afterCapture.winner).toBeNull()
  })
})
