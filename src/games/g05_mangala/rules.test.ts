import { describe, expect, it } from 'vitest'
import {
  P1_STORE,
  P2_STORE,
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalMoves,
  previewMove,
} from './rules'
import type { MangalaState } from './rules'

const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0)

describe('Mangala (g05_mangala) rules', () => {
  it('starts with 48 stones (4 per pit, 0 in stores)', () => {
    const s = createInitialState('turkish')
    expect(sum(s.pits)).toBe(48)
    expect(s.pits[P1_STORE]).toBe(0)
    expect(s.pits[P2_STORE]).toBe(0)
    expect(getLegalMoves(s)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('Turkish Mangala: multi-stone leaves 1 in starting pit and grants extra turn on pit 3 opening', () => {
    const s = createInitialState('turkish')
    // Pit 3 has 4 stones: 1 stays at 3, then 4, 5, 6 (P1_STORE) -> extra turn!
    const prev = previewMove(s, 3)
    expect(prev?.extraTurn).toBe(true)
    expect(prev?.landingPit).toBe(P1_STORE)

    const next = applyMove(s, 3)
    expect(next.pits[3]).toBe(1)
    expect(next.pits[4]).toBe(5)
    expect(next.pits[5]).toBe(5)
    expect(next.pits[P1_STORE]).toBe(1)
    expect(next.turn).toBe('p1')
    expect(next.extraTurn).toBe(true)
    expect(sum(next.pits)).toBe(48)
  })

  it('Turkish Mangala: single stone moves forward one pit (does not stay)', () => {
    const custom: MangalaState = {
      pits: [1, 0, 0, 0, 0, 1, 20, 4, 4, 4, 4, 4, 4, 2],
      turn: 'p1',
      variant: 'turkish',
      winner: null,
      extraTurn: false,
      lastEvent: null,
      lastMove: null,
      moveCount: 0,
    }
    // Single stone in pit 5 goes directly into P1_STORE (6) -> extra turn
    const next = applyMove(custom, 5)
    expect(next.pits[5]).toBe(0)
    expect(next.pits[P1_STORE]).toBe(21)
    expect(next.turn).toBe('p1')
    expect(next.extraTurn).toBe(true)
  })

  it('Turkish Mangala: captures opponent pit when last stone makes it even', () => {
    const custom: MangalaState = {
      pits: [0, 0, 0, 0, 0, 3, 10, 5, 4, 4, 4, 4, 4, 10],
      turn: 'p1',
      variant: 'turkish',
      winner: null,
      extraTurn: false,
      lastEvent: null,
      lastMove: null,
      moveCount: 0,
    }
    // Pit 5 has 3 stones: 1 stays at 5, 1 into 6 (store), 1 into 7 (5 -> 6, EVEN!) -> captures 6
    const next = applyMove(custom, 5)
    expect(next.pits[5]).toBe(1)
    expect(next.pits[7]).toBe(0)
    expect(next.pits[P1_STORE]).toBe(17) // 10 + 1 + 6
    expect(next.lastMove?.captureType).toBe('even')
    expect(sum(next.pits)).toBe(48)
  })

  it('Turkish Mangala: captures opposite pit when landing in own empty pit', () => {
    const custom: MangalaState = {
      pits: [3, 0, 0, 4, 0, 0, 10, 4, 4, 4, 5, 4, 4, 6],
      turn: 'p1',
      variant: 'turkish',
      winner: null,
      extraTurn: false,
      lastEvent: null,
      lastMove: null,
      moveCount: 0,
    }
    // Pit 0 has 3 stones: 1 stays at 0, 1 -> pit 1, 1 -> pit 2 (was empty -> now 1). Opposite of 2 is 10 (has 5).
    const next = applyMove(custom, 0)
    expect(next.pits[2]).toBe(0)
    expect(next.pits[10]).toBe(0)
    expect(next.pits[P1_STORE]).toBe(16) // 10 + 5 + 1
    expect(next.lastMove?.captureType).toBe('opposite')
    expect(sum(next.pits)).toBe(48)
  })

  it('Turkish Mangala: player who empties their side first takes opponent remaining stones', () => {
    const custom: MangalaState = {
      pits: [0, 0, 0, 0, 0, 1, 20, 3, 3, 3, 3, 3, 2, 10],
      turn: 'p1',
      variant: 'turkish',
      winner: null,
      extraTurn: false,
      lastEvent: null,
      lastMove: null,
      moveCount: 0,
    }
    const next = applyMove(custom, 5)
    expect(next.winner).toBe('p1')
    expect(next.pits[P1_STORE]).toBe(20 + 1 + 17)
    expect(next.pits[P2_STORE]).toBe(10)
    expect(sum(next.pits)).toBe(48)
  })

  it('Kalah: picks up all stones from starting pit and sweeps own side at game end', () => {
    const s = createInitialState('kalah')
    // Pit 2 has 4 stones -> 3, 4, 5, 6 (extra turn!) and pit 2 becomes 0
    const next = applyMove(s, 2)
    expect(next.pits[2]).toBe(0)
    expect(next.pits[P1_STORE]).toBe(1)
    expect(next.turn).toBe('p1')
    expect(next.extraTurn).toBe(true)

    const endSetup: MangalaState = {
      pits: [0, 0, 0, 0, 0, 1, 20, 3, 3, 3, 3, 3, 2, 10],
      turn: 'p1',
      variant: 'kalah',
      winner: null,
      extraTurn: false,
      lastEvent: null,
      lastMove: null,
      moveCount: 0,
    }
    const ended = applyMove(endSetup, 5)
    expect(ended.pits[P1_STORE]).toBe(21)
    expect(ended.pits[P2_STORE]).toBe(27)
    expect(ended.winner).toBe('p2')
  })

  it('alpha-beta bot returns a valid legal move for both variants', () => {
    for (const variant of ['turkish', 'kalah'] as const) {
      const s = createInitialState(variant)
      for (const diff of ['kolay', 'orta', 'zor'] as const) {
        const move = chooseBotMove(s, diff)
        expect(move).not.toBeNull()
        expect(getLegalMoves(s)).toContain(move)
      }
    }
  })
})
