import { describe, expect, it } from 'vitest'
import {
  BOARD_SIZE,
  INITIAL_WALLS,
  OPPONENTS,
  applyMove,
  bfsShortestDistance,
  chooseOpponentMove,
  createInitialState,
  getHintMove,
  getLegalPawnMoves,
  validateWallPlacement,
} from './rules'
import type { OpponentId, PeynirState } from './rules'

describe('g43_peynir_pesinde rules', () => {
  it('initializes 9x9 board with 10 walls per player and centered mice', () => {
    const state = createInitialState()
    expect(state.pawns[1]).toEqual({ r: 8, c: 4 })
    expect(state.pawns[2]).toEqual({ r: 0, c: 4 })
    expect(state.wallsLeft[1]).toBe(INITIAL_WALLS)
    expect(state.wallsLeft[2]).toBe(INITIAL_WALLS)
    expect(state.turn).toBe(1)
    expect(state.winner).toBeNull()
    expect(OPPONENTS.map((o) => o.id)).toEqual(['spark', 'eddie', 'caddy', 'anatoli'])
  })

  it('allows straight jump over adjacent opponent and diagonal side-step when blocked', () => {
    const base: PeynirState = {
      ...createInitialState(),
      pawns: { 1: { r: 4, c: 4 }, 2: { r: 3, c: 4 } },
      turn: 1,
    }
    const straightMoves = getLegalPawnMoves(base, 1)
    expect(straightMoves).toContainEqual({ r: 2, c: 4 })
    expect(straightMoves).not.toContainEqual({ r: 3, c: 4 })

    const blockedState: PeynirState = {
      ...base,
      walls: [{ r: 2, c: 4, orientation: 'h' }],
    }
    const sideMoves = getLegalPawnMoves(blockedState, 1)
    expect(sideMoves).not.toContainEqual({ r: 2, c: 4 })
    expect(sideMoves).toContainEqual({ r: 3, c: 3 })
    expect(sideMoves).toContainEqual({ r: 3, c: 5 })
  })

  it('rejects overlapping, crossing, out-of-bounds, and path-blocking walls', () => {
    let state = createInitialState()
    expect(validateWallPlacement(state, { r: -1, c: 0, orientation: 'h' }).reason).toBe('out_of_bounds')
    expect(validateWallPlacement(state, { r: 8, c: 0, orientation: 'v' }).reason).toBe('out_of_bounds')

    state = applyMove(state, { type: 'wall', wall: { r: 3, c: 3, orientation: 'h' } })
    expect(state.wallsLeft[1]).toBe(9)
    expect(validateWallPlacement(state, { r: 3, c: 3, orientation: 'v' }).reason).toBe('overlap')
    expect(validateWallPlacement(state, { r: 3, c: 4, orientation: 'h' }).reason).toBe('overlap')

    // Build an almost-closed wall barrier across row 7 for P1 except column 8
    const barrierState: PeynirState = {
      ...createInitialState(),
      pawns: { 1: { r: 8, c: 4 }, 2: { r: 0, c: 4 } },
      walls: [
        { r: 7, c: 0, orientation: 'h' },
        { r: 7, c: 2, orientation: 'h' },
        { r: 7, c: 4, orientation: 'h' },
        { r: 7, c: 6, orientation: 'h' },
      ],
      turn: 2,
    }
    // Closing the last vertical exit between c=7 and c=8 on row 8 traps P1
    const check = validateWallPlacement(barrierState, { r: 7, c: 7, orientation: 'v' }, 2)
    expect(check.ok).toBe(false)
    expect(check.reason).toBe('blocks_path')
  })

  it('detects win for both players and ignores moves after game end', () => {
    const p1Win = applyMove(
      { ...createInitialState(), pawns: { 1: { r: 1, c: 4 }, 2: { r: 0, c: 2 } }, turn: 1 },
      { type: 'pawn', to: { r: 0, c: 4 } },
    )
    expect(p1Win.winner).toBe(1)
    expect(p1Win.turn).toBe(1)
    expect(applyMove(p1Win, { type: 'pawn', to: { r: 1, c: 4 } })).toBe(p1Win)

    const p2Win = applyMove(
      { ...createInitialState(), pawns: { 1: { r: 7, c: 2 }, 2: { r: 0, c: 4 } }, turn: 2 },
      { type: 'pawn', to: { r: 1, c: 4 } },
    )
    expect(p2Win.winner).toBeNull()

    const p2Final = applyMove(
      { ...createInitialState(), pawns: { 1: { r: 5, c: 2 }, 2: { r: BOARD_SIZE - 2, c: 4 } }, turn: 2 },
      { type: 'pawn', to: { r: BOARD_SIZE - 1, c: 4 } },
    )
    expect(p2Final.winner).toBe(2)
    expect(p2Final.turn).toBe(2)
  })

  it('keeps BFS path invariant and selects legal moves for all 4 opponents and hints', () => {
    const state = createInitialState()
    const ids: OpponentId[] = ['spark', 'eddie', 'caddy', 'anatoli']

    for (const id of ids) {
      const botState: PeynirState = { ...state, turn: 2 }
      const move = chooseOpponentMove(botState, id)
      expect(move).not.toBeNull()
      if (move) {
        const next = applyMove(botState, move)
        expect(next).not.toBe(botState)
        expect(bfsShortestDistance(next.pawns[1], 0, next.walls)).not.toBeNull()
        expect(bfsShortestDistance(next.pawns[2], 8, next.walls)).not.toBeNull()
      }

      // Immediate winning move check
      const nearWin: PeynirState = {
        ...createInitialState(),
        pawns: { 1: { r: 5, c: 2 }, 2: { r: 7, c: 4 } },
        turn: 2,
      }
      const winMove = chooseOpponentMove(nearWin, id)
      expect(winMove).toEqual({ type: 'pawn', to: { r: 8, c: 4 } })
    }

    const hint = getHintMove(state)
    expect(hint).not.toBeNull()
    expect(hint?.path.length).toBeGreaterThan(1)
  })

  it('caddy and getHintMove block an opponent 1 step from goal with a wall', () => {
    const danger: PeynirState = {
      ...createInitialState(),
      pawns: { 1: { r: 1, c: 4 }, 2: { r: 5, c: 4 } },
      turn: 2,
    }
    const caddyMove = chooseOpponentMove(danger, 'caddy')
    expect(caddyMove?.type).toBe('wall')
    if (caddyMove) {
      const next = applyMove(danger, caddyMove)
      expect(bfsShortestDistance(next.pawns[1], 0, next.walls)).toBeGreaterThan(1)
    }
    const hint = getHintMove(danger)
    expect(hint?.move.type).toBe('wall')
  })

  it('anatoli blocks opponent 1 step from goal and penalizes lines where opponent can wall it off', () => {
    const danger: PeynirState = {
      ...createInitialState(),
      pawns: { 1: { r: 1, c: 4 }, 2: { r: 5, c: 4 } },
      turn: 2,
    }
    const move = chooseOpponentMove(danger, 'anatoli')
    expect(move?.type).toBe('wall')
    if (move) {
      const next = applyMove(danger, move)
      expect(bfsShortestDistance(next.pawns[1], 0, next.walls)).toBeGreaterThan(1)
    }

    // With walls on both sides near the center, anatoli must not underestimate opponent wall replies
    const race: PeynirState = {
      ...createInitialState(),
      pawns: { 1: { r: 3, c: 4 }, 2: { r: 4, c: 4 } },
      walls: [
        { r: 4, c: 0, orientation: 'h' },
        { r: 4, c: 2, orientation: 'h' },
        { r: 4, c: 5, orientation: 'h' },
        { r: 4, c: 7, orientation: 'h' },
      ],
      turn: 2,
    }
    const raceMove = chooseOpponentMove(race, 'anatoli')
    expect(raceMove).not.toBeNull()
    if (raceMove) {
      const after = applyMove(race, raceMove)
      expect(after).not.toBe(race)
      // Must either lengthen opponent path or advance safely without illegally trapping
      const oppDist = bfsShortestDistance(after.pawns[1], 0, after.walls)
      const botDist = bfsShortestDistance(after.pawns[2], 8, after.walls)
      expect(oppDist).not.toBeNull()
      expect(botDist).not.toBeNull()
    }
  })
})
