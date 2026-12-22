import { describe, expect, it } from 'vitest'
import { hexKey } from '../../core/geometry'
import {
  ALL_ARENA_HEXES,
  GOLDEN_HEX_KEYS,
  applyArenaMove,
  createInitialArenaState,
  getAllLegalArenaMoves,
  pickArenaBotMove,
  validateArenaMove,
} from './rules'
import type { ArenaState } from './rules'

describe('g03_arena_itisi (Weighted Arena) rules', () => {
  it('initializes 61-cell arena with 7 golden center hexes and symmetric weighted forces', () => {
    expect(ALL_ARENA_HEXES.length).toBe(61)
    expect(GOLDEN_HEX_KEYS.size).toBe(7)
    const state = createInitialArenaState()
    const p1Pieces = Object.values(state.board).filter((p) => p.owner === 1)
    const p2Pieces = Object.values(state.board).filter((p) => p.owner === 2)
    expect(p1Pieces.length).toBe(9)
    expect(p2Pieces.length).toBe(9)
    expect(p1Pieces.reduce((s, p) => s + p.weight, 0)).toBe(16)
    expect(p2Pieces.reduce((s, p) => s + p.weight, 0)).toBe(16)
  })

  it('allows single heavy piece (3) to push two light pieces (1+1=2) by total force rule', () => {
    const state: ArenaState = {
      board: {
        [hexKey(0, 0)]: { owner: 1, weight: 3 },
        [hexKey(1, 0)]: { owner: 2, weight: 1 },
        [hexKey(2, 0)]: { owner: 2, weight: 1 },
      },
      currentPlayer: 1,
      ejected: { 1: 0, 2: 0 },
      arenaPoints: { 1: 0, 2: 0 },
      winner: null,
      winReason: null,
      moveCount: 0,
    }

    // 1 piece of force 3 > 2 pieces of force 1+1=2 -> legal!
    const mv = validateArenaMove(state, [hexKey(0, 0)], 0)
    expect(mv).not.toBeNull()
    expect(mv?.myForce).toBe(3)
    expect(mv?.enemyForce).toBe(2)
    expect(mv?.pushedCount).toBe(2)

    const next = applyArenaMove(state, mv!)
    expect(next.board[hexKey(1, 0)]).toEqual({ owner: 1, weight: 3 })
    expect(next.board[hexKey(2, 0)]).toEqual({ owner: 2, weight: 1 })
    expect(next.board[hexKey(3, 0)]).toEqual({ owner: 2, weight: 1 })
  })

  it('rejects equal force pushes even with more pieces (1+1=2 cannot push single 2)', () => {
    const state: ArenaState = {
      board: {
        [hexKey(0, 0)]: { owner: 1, weight: 1 },
        [hexKey(1, 0)]: { owner: 1, weight: 1 },
        [hexKey(2, 0)]: { owner: 2, weight: 2 },
      },
      currentPlayer: 1,
      ejected: { 1: 0, 2: 0 },
      arenaPoints: { 1: 0, 2: 0 },
      winner: null,
      winReason: null,
      moveCount: 0,
    }

    // Force 2 vs Force 2 -> illegal!
    expect(validateArenaMove(state, [hexKey(0, 0), hexKey(1, 0)], 0)).toBeNull()
  })

  it('awards golden center control point (+1) and wins at 10 points or 4 ejections', () => {
    const statePoints: ArenaState = {
      board: {
        [hexKey(0, 2)]: { owner: 1, weight: 3 },
        [hexKey(0, -3)]: { owner: 2, weight: 1 },
      },
      currentPlayer: 1,
      ejected: { 1: 0, 2: 0 },
      arenaPoints: { 1: 9, 2: 2 },
      winner: null,
      winReason: null,
      moveCount: 15,
    }
    // Move (0,2) -> (0,1) (dirIndex 2: 0,-1), entering the golden zone!
    const mv = validateArenaMove(statePoints, [hexKey(0, 2)], 2)
    expect(mv).not.toBeNull()
    const next = applyArenaMove(statePoints, mv!)
    expect(next.arenaPoints[1]).toBe(10)
    expect(next.winner).toBe(1)
    expect(next.winReason).toBe('points')

    // Test 4th ejection win
    const stateEject: ArenaState = {
      board: {
        [hexKey(3, 0)]: { owner: 1, weight: 3 },
        [hexKey(4, 0)]: { owner: 2, weight: 2 },
      },
      currentPlayer: 1,
      ejected: { 1: 3, 2: 0 },
      arenaPoints: { 1: 0, 2: 0 },
      winner: null,
      winReason: null,
      moveCount: 10,
    }
    const ejMv = validateArenaMove(stateEject, [hexKey(3, 0)], 0)
    expect(ejMv?.ejected).toBe(true)
    const afterEj = applyArenaMove(stateEject, ejMv!)
    expect(afterEj.ejected[1]).toBe(4)
    expect(afterEj.winner).toBe(1)
    expect(afterEj.winReason).toBe('eject')
  })

  it('generates legal moves and picks valid bot move', () => {
    const state = createInitialArenaState()
    expect(getAllLegalArenaMoves(state).length).toBeGreaterThan(20)
    const botMove = pickArenaBotMove(state, 'zor')
    expect(botMove).not.toBeNull()
    expect(validateArenaMove(state, botMove!.cells, botMove!.dirIndex)).not.toBeNull()
  })

  it('takes immediate winning ejection move on kolay and orta difficulties', () => {
    const stateEject: ArenaState = {
      board: {
        [hexKey(3, 0)]: { owner: 1, weight: 3 },
        [hexKey(4, 0)]: { owner: 2, weight: 2 },
        [hexKey(-2, 0)]: { owner: 1, weight: 1 },
        [hexKey(-1, 0)]: { owner: 1, weight: 1 },
      },
      currentPlayer: 1,
      ejected: { 1: 3, 2: 0 },
      arenaPoints: { 1: 0, 2: 0 },
      winner: null,
      winReason: null,
      moveCount: 10,
    }
    for (const diff of ['kolay', 'orta', 'zor'] as const) {
      const m = pickArenaBotMove(stateEject, diff)
      expect(m).not.toBeNull()
      expect(applyArenaMove(stateEject, m!).winner).toBe(1)
    }
  })
})
