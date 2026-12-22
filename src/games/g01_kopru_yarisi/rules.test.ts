import { describe, expect, it } from 'vitest'
import {
  applyMove,
  bfsShortestDistance,
  chooseBotMove,
  createInitialState,
  getLegalPawnMoves,
  goalRowFor,
  validateWallPlacement,
} from './rules'
import type { QuoridorState, Wall } from './rules'

describe('g01_kopru_yarisi (Köprü Yarışı / Quoridor)', () => {
  it('initializes 9x9 board with 10 walls each and shortest path = 8', () => {
    const state = createInitialState()
    expect(state.pawns[1]).toEqual({ r: 8, c: 4 })
    expect(state.pawns[2]).toEqual({ r: 0, c: 4 })
    expect(state.wallsLeft[1]).toBe(10)
    expect(state.wallsLeft[2]).toBe(10)
    expect(bfsShortestDistance(state.pawns[1], goalRowFor(1), state.walls)).toBe(8)
    expect(bfsShortestDistance(state.pawns[2], goalRowFor(2), state.walls)).toBe(8)
  })

  it('jumps straight over adjacent opponent pawn', () => {
    const state: QuoridorState = {
      ...createInitialState(),
      pawns: { 1: { r: 4, c: 4 }, 2: { r: 3, c: 4 } },
      turn: 1,
    }
    const moves = getLegalPawnMoves(state, 1)
    expect(moves).toContainEqual({ r: 2, c: 4 })
    expect(moves).not.toContainEqual({ r: 3, c: 4 })
  })

  it('allows diagonal side-step when straight jump behind opponent is blocked by wall', () => {
    const wallBehindOpp: Wall = { r: 2, c: 4, orientation: 'h' }
    const state: QuoridorState = {
      ...createInitialState(),
      pawns: { 1: { r: 4, c: 4 }, 2: { r: 3, c: 4 } },
      walls: [wallBehindOpp],
      turn: 1,
    }
    const moves = getLegalPawnMoves(state, 1)
    expect(moves).not.toContainEqual({ r: 2, c: 4 })
    expect(moves).toContainEqual({ r: 3, c: 3 })
    expect(moves).toContainEqual({ r: 3, c: 5 })
  })

  it('rejects overlapping and crossing walls', () => {
    const state: QuoridorState = {
      ...createInitialState(),
      walls: [{ r: 3, c: 3, orientation: 'h' }],
    }
    // Exact overlap
    expect(validateWallPlacement(state, { r: 3, c: 3, orientation: 'h' }).reason).toBe('overlap')
    // Crossing vertical wall at same center
    expect(validateWallPlacement(state, { r: 3, c: 3, orientation: 'v' }).reason).toBe('overlap')
    // Half-overlapping horizontal wall
    expect(validateWallPlacement(state, { r: 3, c: 4, orientation: 'h' }).reason).toBe('overlap')
    expect(validateWallPlacement(state, { r: 3, c: 2, orientation: 'h' }).reason).toBe('overlap')
    // Non-overlapping adjacent horizontal wall
    expect(validateWallPlacement(state, { r: 3, c: 5, orientation: 'h' }).ok).toBe(true)
  })

  it('rejects a wall that seals off the last BFS path of either player', () => {
    // Seal row 0 across cols 0..7 with horizontal walls, leaving only col 8 open
    const walls: Wall[] = [
      { r: 0, c: 0, orientation: 'h' },
      { r: 0, c: 2, orientation: 'h' },
      { r: 0, c: 4, orientation: 'h' },
      { r: 0, c: 6, orientation: 'h' },
    ]
    const state: QuoridorState = {
      ...createInitialState(),
      walls,
      pawns: { 1: { r: 4, c: 4 }, 2: { r: 0, c: 0 } },
    }
    // Closing the remaining vertical exit at col 7->8 on row 0 traps player 2
    const sealingWall: Wall = { r: 0, c: 7, orientation: 'v' }
    const res = validateWallPlacement(state, sealingWall)
    expect(res.ok).toBe(false)
    expect(res.reason).toBe('blocks_path')
    expect(res.message).toContain('son yolunu kapatıyor')
  })

  it('detects win upon reaching target row and bot chooses legal move', () => {
    const nearWin: QuoridorState = {
      ...createInitialState(),
      pawns: { 1: { r: 1, c: 4 }, 2: { r: 4, c: 4 } },
      turn: 1,
    }
    const won = applyMove(nearWin, { type: 'pawn', to: { r: 0, c: 4 } })
    expect(won.winner).toBe(1)

    const botState: QuoridorState = { ...createInitialState(), turn: 2 }
    const botMove = chooseBotMove(botState, 'orta')
    expect(botMove).not.toBeNull()
    if (botMove) {
      const next = applyMove(botState, botMove)
      expect(next.turn).toBe(1)
    }
  })

  it('zor bot blocks opponent 1 step from goal with a wall instead of racing blindly', () => {
    const state: QuoridorState = {
      ...createInitialState(),
      pawns: { 1: { r: 1, c: 4 }, 2: { r: 5, c: 4 } },
      turn: 2,
    }
    const botMove = chooseBotMove(state, 'zor')
    expect(botMove?.type).toBe('wall')
    if (botMove) {
      const next = applyMove(state, botMove)
      expect(bfsShortestDistance(next.pawns[1], goalRowFor(1), next.walls)).toBeGreaterThan(1)
    }
  })
})
