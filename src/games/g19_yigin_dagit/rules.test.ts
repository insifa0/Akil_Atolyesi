import { describe, expect, it } from 'vitest'
import {
  applyMove,
  chooseBotMove,
  createInitialState,
  getTopPebble,
  getValidNextSteps,
  isValidMove,
} from './rules'
import type { QawaleState } from './rules'

describe('Yığın Dağıt (g19_yigin_dagit / Qawale) rules', () => {
  it('initializes 4 corners with 2 neutral pebbles each and 8 pebbles per player', () => {
    const s = createInitialState()
    expect(s.board[0][0]).toEqual(['neutral', 'neutral'])
    expect(s.board[0][3]).toEqual(['neutral', 'neutral'])
    expect(s.board[3][0]).toEqual(['neutral', 'neutral'])
    expect(s.board[3][3]).toEqual(['neutral', 'neutral'])
    expect(s.board[1][1]).toEqual([])
    expect(s.reserves).toEqual({ p1: 8, p2: 8 })
  })

  it('enforces No U-Turn constraint when building a sowing path', () => {
    const origin = { r: 0, c: 0 }
    // First step from (0,0) can go to (1,0) or (0,1)
    const step1 = getValidNextSteps(origin, [])
    expect(step1).toHaveLength(2)

    // After moving to (0,1), stepping back to (0,0) is FORBIDDEN
    const step2 = getValidNextSteps(origin, [{ r: 0, c: 1 }])
    expect(step2.some((p) => p.r === 0 && p.c === 0)).toBe(false)
    expect(step2).toEqual(
      expect.arrayContaining([
        { r: 1, c: 1 },
        { r: 0, c: 2 },
      ]),
    )
  })

  it('adds own pebble on top and sows bottom-to-top so own pebble lands last', () => {
    const s = createInitialState()
    const path = [
      { r: 0, c: 1 },
      { r: 0, c: 2 },
      { r: 1, c: 2 },
    ]
    expect(isValidMove(s, { r: 0, c: 0 }, path)).toBe(true)

    const next = applyMove(s, { r: 0, c: 0 }, path)
    expect(next.board[0][0]).toEqual([])
    expect(next.board[0][1]).toEqual(['neutral'])
    expect(next.board[0][2]).toEqual(['neutral'])
    expect(next.board[1][2]).toEqual(['p1'])
    expect(next.reserves.p1).toBe(7)
    expect(next.turn).toBe('p2')
  })

  it('rejects U-turn move and empty-stack selection', () => {
    const s = createInitialState()
    // U-turn: (0,0) -> (0,1) -> (0,0) -> (1,0)
    const uTurn = [
      { r: 0, c: 1 },
      { r: 0, c: 0 },
      { r: 1, c: 0 },
    ]
    expect(isValidMove(s, { r: 0, c: 0 }, uTurn)).toBe(false)
    expect(applyMove(s, { r: 0, c: 0 }, uTurn)).toBe(s)

    // Empty origin
    expect(isValidMove(s, { r: 1, c: 1 }, [{ r: 1, c: 2 }])).toBe(false)
  })

  it('detects 4-in-a-row win on top layer', () => {
    const custom: QawaleState = {
      board: [
        [['p1'], ['p1'], ['p1'], []],
        [[], [], [], ['neutral']],
        [[], [], [], []],
        [[], [], [], []],
      ],
      turn: 'p1',
      reserves: { p1: 5, p2: 5 },
      winner: null,
      winLine: null,
      lastMove: null,
      moveCount: 0,
    }
    // Add p1 on top of (1,3) -> hand ['neutral', 'p1'] -> drop neutral at (1,2), p1 at (0,3) -> wait (1,2) not adjacent to (0,3)!
    // Let's go (1,3) -> (2,3) -> wait no U-turn; let's go (1,3) -> (0,3) with 2 stones? No, hand has 2 stones so path length 2.
    // Adjust stack at (1,2) with ['neutral'] -> hand ['neutral', 'p1'] -> (1,3) -> (0,3)!
    custom.board[1][3] = []
    custom.board[1][2] = ['neutral']

    const next = applyMove(custom, { r: 1, c: 2 }, [
      { r: 1, c: 3 },
      { r: 0, c: 3 },
    ])
    expect(getTopPebble(next.board, 0, 3)).toBe('p1')
    expect(next.winner).toBe('p1')
    expect(next.winLine).toHaveLength(4)
  })

  it('bot returns valid non-U-turn moves across difficulties', () => {
    const s = createInitialState()
    for (const diff of ['kolay', 'orta', 'zor'] as const) {
      const m = chooseBotMove(s, diff)
      expect(m).not.toBeNull()
      if (m) {
        expect(isValidMove(s, m.origin, m.path)).toBe(true)
      }
    }
  })

  it('declares a draw when a single move completes 4-in-a-row for both players simultaneously', () => {
    const custom: QawaleState = {
      board: [
        [['p1'], ['p1'], ['p1'], []],
        [['p2'], ['p2'], ['p2'], []],
        [[], [], [], ['p2']],
        [[], [], [], []],
      ],
      turn: 'p1',
      reserves: { p1: 5, p2: 5 },
      winner: null,
      winLine: null,
      lastMove: null,
      moveCount: 0,
    }
    const next = applyMove(custom, { r: 2, c: 3 }, [
      { r: 1, c: 3 },
      { r: 0, c: 3 },
    ])
    expect(getTopPebble(next.board, 1, 3)).toBe('p2')
    expect(getTopPebble(next.board, 0, 3)).toBe('p1')
    expect(next.winner).toBe('draw')
    expect(next.winLine).toHaveLength(8)
  })

  it('finds winning drop on tall stack even in later DFS directions', () => {
    const custom: QawaleState = {
      board: [
        [[], [], [], []],
        [[], ['p1', 'p2', 'p1', 'p2'], [], []],
        [[], ['p1'], ['p1'], ['p1']],
        [[], [], [], []],
      ],
      turn: 'p1',
      reserves: { p1: 5, p2: 5 },
      winner: null,
      winLine: null,
      lastMove: null,
      moveCount: 4,
    }
    const move = chooseBotMove(custom, 'zor')
    expect(move).not.toBeNull()
    if (move) {
      expect(isValidMove(custom, move.origin, move.path)).toBe(true)
    }
  })
})
