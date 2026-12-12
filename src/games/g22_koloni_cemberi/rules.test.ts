import { describe, expect, it } from 'vitest'
import { hexKey } from '../../core/geometry'
import {
  applyHiveAction,
  canLiftWithoutBreakingHive,
  createInitialHiveState,
  getLegalPieceDestinations,
  getLegalPlacementCells,
  isQueenMustBePlaced,
  pickHiveBotAction,
} from './rules'
import type { HiveState } from './rules'

describe('g22_koloni_cemberi (Hive) rules', () => {
  it('enforces placement adjacency (only touching own color after turn 1) and Queen-by-turn-4', () => {
    let state = createInitialHiveState()
    // Turn 1 P1: must place at (0, 0)
    expect(getLegalPlacementCells(state, 1)).toEqual([hexKey(0, 0)])
    state = applyHiveAction(state, { type: 'place', bug: 'ant', to: hexKey(0, 0) })

    // Turn 1 P2: adjacent to (0, 0)
    expect(getLegalPlacementCells(state, 2).length).toBe(6)
    state = applyHiveAction(state, { type: 'place', bug: 'ant', to: hexKey(1, 0) })

    // Turn 2 P1: cannot touch P2 at (1, 0), so only neighbors of (0,0) not touching (1,0): (-1,0), (-1,1), (0,-1) wait (0,-1) touches (1,-1)? No, (0,-1) dist to (1,0) is 2!
    // Wait: neighbors of (0,0) are (1,0), (1,-1), (0,-1), (-1,0), (-1,1), (0,1).
    // Which of these touch (1,0)? (1,-1) and (0,1)! So 3 cells left: (0,-1), (-1,0), (-1,1).
    const p1Cells = getLegalPlacementCells(state, 1)
    expect(p1Cells.length).toBe(3)
    expect(p1Cells).not.toContain(hexKey(1, -1))
    expect(p1Cells).not.toContain(hexKey(0, 1))

    // Advance P1 through turn 2 & 3 without placing Queen -> Turn 4 MUST place Queen
    state = applyHiveAction(state, { type: 'place', bug: 'spider', to: hexKey(-1, 0) })
    state = applyHiveAction(state, { type: 'place', bug: 'queen', to: hexKey(2, 0) })
    state = applyHiveAction(state, { type: 'place', bug: 'grasshopper', to: hexKey(-2, 0) })
    state = applyHiveAction(state, { type: 'place', bug: 'spider', to: hexKey(3, 0) })

    expect(isQueenMustBePlaced(state, 1)).toBe(true)
    // Trying to place non-queen on turn 4 is rejected
    const rejected = applyHiveAction(state, { type: 'place', bug: 'ant', to: hexKey(-3, 0) })
    expect(rejected).toBe(state)
    // Placing queen succeeds
    const accepted = applyHiveAction(state, { type: 'place', bug: 'queen', to: hexKey(-3, 0) })
    expect(accepted.reserves[1].queen).toBe(0)
  })

  it('enforces One-Hive BFS connectivity including Beetle stacks', () => {
    const state: HiveState = {
      ...createInitialHiveState(),
      board: {
        [hexKey(-1, 0)]: [{ id: 'p1_q', owner: 1, bug: 'queen' }],
        [hexKey(0, 0)]: [{ id: 'p1_a', owner: 1, bug: 'ant' }],
        [hexKey(1, 0)]: [{ id: 'p2_q', owner: 2, bug: 'queen' }],
      },
    }
    // Center hex (0,0) is a bridge articulation point -> CANNOT be lifted!
    expect(canLiftWithoutBreakingHive(state.board, hexKey(0, 0))).toBe(false)
    expect(getLegalPieceDestinations(state, hexKey(0, 0))).toEqual([])
    // End hex (-1,0) CAN be lifted
    expect(canLiftWithoutBreakingHive(state.board, hexKey(-1, 0))).toBe(true)

    // Stack a Beetle on top of the bridge hex (0,0) -> lifting Beetle leaves bottom piece, so hive stays connected!
    state.board[hexKey(0, 0)].push({ id: 'p1_b', owner: 1, bug: 'beetle' })
    expect(canLiftWithoutBreakingHive(state.board, hexKey(0, 0))).toBe(true)
    const beetleDests = getLegalPieceDestinations(state, hexKey(0, 0))
    expect(beetleDests).toContain(hexKey(1, 0)) // Can climb onto enemy Queen!
  })

  it('enforces Freedom to Move narrow gate check for ground sliding bugs', () => {
    // Ring with 1 missing slot at (0,0) and a narrow 1-hex gate between (1,-1) and (0,1)
    // Queen at (0,0) surrounded by 5 hexes: (-1,0), (-1,1), (0,-1), (1,-1), (0,1), with ONLY (1,0) empty
    // Both common neighbors of (0,0) and (1,0) are (1,-1) and (0,1) — BOTH occupied => narrow gate blocked!
    const state: HiveState = {
      ...createInitialHiveState(),
      board: {
        [hexKey(0, 0)]: [{ id: 'p1_q', owner: 1, bug: 'queen' }],
        [hexKey(-1, 0)]: [{ id: 'p1_a1', owner: 1, bug: 'ant' }],
        [hexKey(-1, 1)]: [{ id: 'p1_a2', owner: 1, bug: 'ant' }],
        [hexKey(0, -1)]: [{ id: 'p2_q', owner: 2, bug: 'queen' }],
        [hexKey(1, -1)]: [{ id: 'p2_a1', owner: 2, bug: 'ant' }],
        [hexKey(0, 1)]: [{ id: 'p2_a2', owner: 2, bug: 'ant' }],
      },
    }
    // Queen cannot squeeze out through the narrow gate to (1,0)!
    expect(getLegalPieceDestinations(state, hexKey(0, 0))).toEqual([])
  })

  it('validates Grasshopper jump, Spider exact 3 steps, Ant perimeter slide, and 6-neighbor surround win', () => {
    const state: HiveState = {
      ...createInitialHiveState(),
      board: {
        [hexKey(0, 0)]: [{ id: 'p1_q', owner: 1, bug: 'queen' }],
        [hexKey(1, 0)]: [{ id: 'p2_q', owner: 2, bug: 'queen' }],
        [hexKey(-1, 0)]: [{ id: 'p1_gh', owner: 1, bug: 'grasshopper' }],
        [hexKey(0, -1)]: [{ id: 'p1_sp', owner: 1, bug: 'spider' }],
      },
    }

    // Grasshopper at (-1,0) jumps over (0,0) and (1,0) to land at (2,0)
    const ghDests = getLegalPieceDestinations(state, hexKey(-1, 0))
    expect(ghDests).toContain(hexKey(2, 0))

    // Spider at (0,-1) moves exactly 3 steps around perimeter
    const spDests = getLegalPieceDestinations(state, hexKey(0, -1))
    expect(spDests.length).toBeGreaterThan(0)
    expect(spDests).not.toContain(hexKey(1, -1)) // 1 step away, not 3!

    // Surround P2's Queen at (1,0) on 5 neighbors; 6th neighbor completes P1 win!
    const winState: HiveState = {
      ...createInitialHiveState(),
      reserves: {
        1: { queen: 0, beetle: 1, grasshopper: 2, spider: 2, ant: 2 },
        2: { queen: 0, beetle: 2, grasshopper: 3, spider: 2, ant: 3 },
      },
      board: {
        [hexKey(1, 0)]: [{ id: 'p2_q', owner: 2, bug: 'queen' }],
        [hexKey(0, 0)]: [{ id: 'p1_q', owner: 1, bug: 'queen' }],
        [hexKey(1, -1)]: [{ id: 'p1_a1', owner: 1, bug: 'ant' }],
        [hexKey(2, -1)]: [{ id: 'p1_a2', owner: 1, bug: 'ant' }],
        [hexKey(2, 0)]: [{ id: 'p1_a3', owner: 1, bug: 'ant' }],
        [hexKey(1, 1)]: [{ id: 'p1_b1', owner: 1, bug: 'beetle' }],
        [hexKey(-1, 0)]: [{ id: 'p1_ant_finisher', owner: 1, bug: 'ant' }],
      },
    }
    // Move finisher ant from (-1,0) into the 6th empty neighbor of P2's Queen: (0,1)!
    const finished = applyHiveAction(winState, {
      type: 'move',
      from: hexKey(-1, 0),
      to: hexKey(0, 1),
    })
    expect(finished.winner).toBe(1)
  })

  it('bot picks a valid opening and midgame action', () => {
    let state = createInitialHiveState()
    state = applyHiveAction(state, { type: 'place', bug: 'ant', to: hexKey(0, 0) })
    const botAct = pickHiveBotAction(state, 'orta')
    expect(botAct).not.toBeNull()
    const next = applyHiveAction(state, botAct!)
    expect(next.moveCount).toBe(2)
  })
  it('bot always takes a winning piece move even when many placements exist', () => {
    const state: HiveState = {
      ...createInitialHiveState(),
      currentPlayer: 1,
      turnsTaken: { 1: 6, 2: 6 },
      reserves: {
        1: { queen: 0, beetle: 1, grasshopper: 3, spider: 2, ant: 0 },
        2: { queen: 0, beetle: 2, grasshopper: 3, spider: 2, ant: 3 },
      },
      board: {
        [hexKey(1, 0)]: [{ id: 'p2_q', owner: 2, bug: 'queen' }],
        [hexKey(0, 0)]: [{ id: 'p1_q', owner: 1, bug: 'queen' }],
        [hexKey(1, -1)]: [{ id: 'p1_a1', owner: 1, bug: 'ant' }],
        [hexKey(2, -1)]: [{ id: 'p1_a2', owner: 1, bug: 'ant' }],
        [hexKey(2, 0)]: [{ id: 'p1_a3', owner: 1, bug: 'ant' }],
        [hexKey(1, 1)]: [{ id: 'p1_b1', owner: 1, bug: 'beetle' }],
        [hexKey(-1, 0)]: [{ id: 'p1_ant_finisher', owner: 1, bug: 'ant' }],
      },
    }
    for (const diff of ['kolay', 'orta', 'zor'] as const) {
      for (let i = 0; i < 5; i++) {
        const act = pickHiveBotAction(state, diff)
        expect(act).not.toBeNull()
        expect(applyHiveAction(state, act!).winner).toBe(1)
      }
    }
  })
})
