import { describe, expect, it } from 'vitest'
import {
  BOARD_SIZE,
  INITIAL_WALLS,
  applyMove,
  bfsShortestDistance,
  bfsShortestPath,
  collectCandidateWalls,
  createInitialState,
  getLegalPawnMoves,
  goalRowFor,
  validateWallPlacement,
  wallsCollide,
} from './quoridor'

describe('core/quoridor', () => {
  it('initializes standard 9x9 board and detects wall collisions', () => {
    const s = createInitialState()
    expect(s.pawns[1]).toEqual({ r: BOARD_SIZE - 1, c: 4 })
    expect(s.wallsLeft[1]).toBe(INITIAL_WALLS)
    expect(bfsShortestDistance(s.pawns[1], goalRowFor(1), s.walls)).toBe(8)
    expect(bfsShortestPath(s.pawns[2], goalRowFor(2), s.walls)?.length).toBe(9)

    expect(
      wallsCollide({ r: 3, c: 3, orientation: 'h' }, { r: 3, c: 3, orientation: 'v' }),
    ).toBe(true)
    expect(
      wallsCollide({ r: 3, c: 3, orientation: 'h' }, { r: 3, c: 4, orientation: 'h' }),
    ).toBe(true)
    expect(
      wallsCollide({ r: 3, c: 3, orientation: 'h' }, { r: 3, c: 5, orientation: 'h' }),
    ).toBe(false)
  })

  it('supports custom validation messages and blocks sealing last path', () => {
    let s = createInitialState()
    s = {
      ...s,
      pawns: { 1: { r: 8, c: 0 }, 2: { r: 0, c: 4 } },
      walls: [{ r: 7, c: 0, orientation: 'v' }],
    }
    const check = validateWallPlacement(
      s,
      { r: 6, c: 0, orientation: 'h' },
      1,
      { blocksPlayer1: 'Farenin yolu kapandı!' },
    )
    expect(check.ok).toBe(false)
    expect(check.reason).toBe('blocks_path')
    expect(check.message).toBe('Farenin yolu kapandı!')
  })

  it('supports straight jump, pawn advance, and candidate wall collection', () => {
    const s = createInitialState()
    const faceOff = { ...s, pawns: { 1: { r: 4, c: 4 }, 2: { r: 3, c: 4 } } }
    expect(getLegalPawnMoves(faceOff)).toContainEqual({ r: 2, c: 4 })
    const moved = applyMove(faceOff, { type: 'pawn', to: { r: 2, c: 4 } })
    expect(moved.pawns[1]).toEqual({ r: 2, c: 4 })
    expect(collectCandidateWalls(faceOff, 1, { maxOppSteps: 4, maxSelfSteps: 2 }).length).toBeGreaterThan(0)
  })
})
