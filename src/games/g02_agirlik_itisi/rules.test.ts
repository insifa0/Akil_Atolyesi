import { describe, expect, it } from 'vitest'
import { hexKey } from '../../core/geometry'
import {
  ALL_HEXES,
  applyAbaloneMove,
  createInitialAbaloneState,
  getAllLegalMoves,
  getLineAxis,
  pickAbaloneBotMove,
  validateMove,
} from './rules'
import type { AbaloneState } from './rules'

describe('g02_agirlik_itisi (Abalone) rules', () => {
  it('initializes 61-cell hex board with 14 marbles per player', () => {
    expect(ALL_HEXES.length).toBe(61)
    const state = createInitialAbaloneState()
    const p1 = Object.values(state.board).filter((v) => v === 1).length
    const p2 = Object.values(state.board).filter((v) => v === 2).length
    expect(p1).toBe(14)
    expect(p2).toBe(14)
    expect(state.currentPlayer).toBe(1)
    expect(state.winner).toBeNull()
  })

  it('validates collinear contiguous selections of 1 to 3 marbles', () => {
    expect(getLineAxis([hexKey(0, 0)])).toBe(-1)
    expect(getLineAxis([hexKey(0, 0), hexKey(1, 0)])).toBe(0)
    expect(getLineAxis([hexKey(-1, 0), hexKey(0, 0), hexKey(1, 0)])).toBe(0)
    // Non-contiguous
    expect(getLineAxis([hexKey(-1, 0), hexKey(1, 0)])).toBeNull()
    // Bent triangle (not collinear)
    expect(getLineAxis([hexKey(0, 0), hexKey(1, 0), hexKey(0, 1)])).toBeNull()
    // Too many marbles (4)
    expect(getLineAxis([hexKey(-1, 0), hexKey(0, 0), hexKey(1, 0), hexKey(2, 0)])).toBeNull()
  })

  it('allows broadside moves only into empty cells and forbids broadside pushing', () => {
    const custom: AbaloneState = {
      board: {
        [hexKey(0, 0)]: 1,
        [hexKey(1, 0)]: 1,
        [hexKey(0, 1)]: 2, // Blocks broadside move in dir 5 (0, +1)
      },
      currentPlayer: 1,
      pushedOut: { 1: 0, 2: 0 },
      winner: null,
      moveCount: 0,
      lastMove: null,
    }

    // Broadside toward (0, -1) (dirIndex 2) is empty -> legal
    const legalBroadside = validateMove(custom, [hexKey(0, 0), hexKey(1, 0)], 2)
    expect(legalBroadside).not.toBeNull()
    expect(legalBroadside?.kind).toBe('broadside')

    // Broadside toward (0, +1) (dirIndex 5) is blocked by enemy -> illegal
    const blockedBroadside = validateMove(custom, [hexKey(0, 0), hexKey(1, 0)], 5)
    expect(blockedBroadside).toBeNull()
  })

  it('enforces inline sumito superiority (3v2, 2v1 legal; 2v2, 1v1 illegal) and ejection', () => {
    const custom: AbaloneState = {
      board: {
        [hexKey(0, 0)]: 1,
        [hexKey(1, 0)]: 1,
        [hexKey(2, 0)]: 1,
        [hexKey(3, 0)]: 2,
        [hexKey(4, 0)]: 2, // On the right rim of r=0!
      },
      currentPlayer: 1,
      pushedOut: { 1: 5, 2: 0 },
      winner: null,
      moveCount: 10,
      lastMove: null,
    }

    // 2v2 should be illegal
    expect(validateMove(custom, [hexKey(1, 0), hexKey(2, 0)], 0)).toBeNull()

    // 3v2 along dir 0 (+1, 0) pushes (4,0) off the board -> wins on 6th ejection!
    const mv = validateMove(custom, [hexKey(0, 0), hexKey(1, 0), hexKey(2, 0)], 0)
    expect(mv).not.toBeNull()
    expect(mv?.pushedCount).toBe(2)
    expect(mv?.ejected).toBe(true)

    const next = applyAbaloneMove(custom, mv!)
    expect(next.pushedOut[1]).toBe(6)
    expect(next.winner).toBe(1)
    expect(next.board[hexKey(0, 0)]).toBeUndefined()
    expect(next.board[hexKey(3, 0)]).toBe(1)
    expect(next.board[hexKey(4, 0)]).toBe(2)
  })

  it('generates legal moves and selects a valid bot move', () => {
    const state = createInitialAbaloneState()
    const legal = getAllLegalMoves(state)
    expect(legal.length).toBeGreaterThan(20)
    const botMove = pickAbaloneBotMove(state, 'orta')
    expect(botMove).not.toBeNull()
    expect(validateMove(state, botMove!.cells, botMove!.dirIndex)).not.toBeNull()
  })
})
