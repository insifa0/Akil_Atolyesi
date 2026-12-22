import { describe, expect, it } from 'vitest'
import {
  BACK_SPEEDS,
  OUT_SPEEDS,
  P2_BACK_SPEEDS,
  P2_OUT_SPEEDS,
  applySquadroMove,
  countFinished,
  createInitialSquadroState,
  getPieceSpeed,
  pickSquadroBotLane,
  previewSquadroMove,
} from './rules'

describe('g20_capraz_yaris (Squadro) rules', () => {
  it('initializes 5 pieces per player with correct outbound and return speed tables', () => {
    expect(OUT_SPEEDS).toEqual([1, 3, 2, 3, 1])
    expect(BACK_SPEEDS).toEqual([3, 1, 2, 1, 3])
    expect(P2_OUT_SPEEDS).toEqual([3, 1, 2, 1, 3])
    expect(P2_BACK_SPEEDS).toEqual([1, 3, 2, 3, 1])
    const state = createInitialSquadroState()
    expect(state.pieces[1].map((p) => getPieceSpeed(p, 1))).toEqual([1, 3, 2, 3, 1])
    expect(state.pieces[2].map((p) => getPieceSpeed(p, 2))).toEqual([3, 1, 2, 1, 3])
  })

  it('turns around at turnaround dock (pos=6) and switches to return speed', () => {
    const state = createInitialSquadroState()
    state.pieces[1][1].pos = 4 // Lane 1 has out speed 3, back speed 1
    const next = applySquadroMove(state, 1)
    expect(next.pieces[1][1].pos).toBe(6)
    expect(next.pieces[1][1].dir).toBe('back')
    expect(getPieceSpeed(next.pieces[1][1])).toBe(1)
  })

  it('jumps consecutive opponent pieces, stops on first empty square, and resets all jumped opponents', () => {
    const state = createInitialSquadroState()
    // P1 lane 2 (row 3, out speed 2) starts at pos 1 -> wants to move right across c=2, c=3
    state.pieces[1][2] = { lane: 2, pos: 1, dir: 'out', finished: false }
    // Put P2 lane 1 (col 2, heading out) at row 3 => P2.pos = 5 - 2 = 3
    state.pieces[2][1] = { lane: 1, pos: 3, dir: 'out', finished: false }
    // Put P2 lane 2 (col 3, heading back!) at row 3 => P2.pos = 3
    state.pieces[2][2] = { lane: 2, pos: 3, dir: 'back', finished: false }

    const pv = previewSquadroMove(state, 2)
    expect(pv?.toPos).toBe(4) // Jumps both col 2 and col 3, lands on first empty square col 4!
    expect(pv?.jumpedOpponentLanes).toEqual([1, 2])

    const next = applySquadroMove(state, 2)
    expect(next.pieces[1][2].pos).toBe(4)
    expect(next.pieces[2][1].pos).toBe(0) // Was 'out' -> sent back to start dock 0
    expect(next.pieces[2][2].pos).toBe(6) // Was 'back' -> sent back to turnaround dock 6
  })

  it('wins when 4 of 5 pieces finish their round trip', () => {
    const state = createInitialSquadroState()
    state.pieces[1][0].finished = true
    state.pieces[1][1].finished = true
    state.pieces[1][2].finished = true
    state.pieces[1][3] = { lane: 3, pos: 1, dir: 'back', finished: false }
    const next = applySquadroMove(state, 3)
    expect(countFinished(next, 1)).toBe(4)
    expect(next.winner).toBe(1)
  })

  it('bot selects a legal move across all difficulty levels', () => {
    const state = createInitialSquadroState()
    for (const diff of ['kolay', 'orta', 'zor'] as const) {
      const lane = pickSquadroBotLane(state, diff)
      expect(lane).not.toBeNull()
      expect(lane!).toBeGreaterThanOrEqual(0)
      expect(lane!).toBeLessThanOrEqual(4)
    }
  })
})
