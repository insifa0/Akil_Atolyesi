import { describe, expect, it } from 'vitest'
import {
  POLYOMINOES,
  POLYOMINO_MAP,
  applyMove,
  chooseBotMove,
  createInitialState,
  getStartAnchor,
  validatePlacement,
} from './rules'

describe('Köşe Blokları (g14_kose_bloklari) rules', () => {
  it('defines all 21 standard polyominoes totaling 89 squares', () => {
    expect(POLYOMINOES).toHaveLength(21)
    const totalSquares = POLYOMINOES.reduce((sum, p) => sum + p.size, 0)
    expect(totalSquares).toBe(89)
  })

  it('requires first move to cover starting anchor point', () => {
    const state = createInitialState(14)
    const start = getStartAnchor(14, 'p1')
    expect(start).toEqual({ x: 4, y: 4 })

    const m1 = POLYOMINO_MAP['M1'].cells
    expect(validatePlacement(state, 'p1', 'M1', m1, 0, 0).ok).toBe(false)
    expect(validatePlacement(state, 'p1', 'M1', m1, 4, 4).ok).toBe(true)
  })

  it('enforces corner contact and forbids edge contact with own pieces', () => {
    let state = createInitialState(14)
    const m1 = POLYOMINO_MAP['M1'].cells
    // P1 places M1 at (4,4)
    state = applyMove(state, { pieceId: 'M1', cells: m1, ox: 4, oy: 4 })
    // P2 places M1 at (9,9)
    state = applyMove(state, { pieceId: 'M1', cells: m1, ox: 9, oy: 9 })

    expect(state.turn).toBe('p1')
    const d2 = POLYOMINO_MAP['D2'].cells // (0,0), (1,0)

    // Edge contact at (5,4) -> FORBIDDEN
    expect(validatePlacement(state, 'p1', 'D2', d2, 5, 4).ok).toBe(false)
    // No contact at (0,0) -> FORBIDDEN
    expect(validatePlacement(state, 'p1', 'D2', d2, 0, 0).ok).toBe(false)
    // Pure diagonal corner contact at (5,5)-(6,5) -> ALLOWED
    expect(validatePlacement(state, 'p1', 'D2', d2, 5, 5).ok).toBe(true)
  })

  it('allows touching opponent pieces along edges', () => {
    let state = createInitialState(14)
    // P1 places I5 horizontally at (4,4)..(8,4)
    state = applyMove(state, {
      pieceId: 'I5',
      cells: POLYOMINO_MAP['I5'].cells,
      ox: 4,
      oy: 4,
    })
    // P2 places I5 horizontally at (5,9)..(9,9)
    state = applyMove(state, {
      pieceId: 'I5',
      cells: POLYOMINO_MAP['I5'].cells,
      ox: 5,
      oy: 9,
    })
    expect(state.placedSquares.p1).toBe(5)
    expect(state.placedSquares.p2).toBe(5)
  })

  it('supports 20x20 mode and bot selects legal moves', () => {
    const state = createInitialState(20)
    expect(getStartAnchor(20, 'p1')).toEqual({ x: 0, y: 0 })
    expect(getStartAnchor(20, 'p2')).toEqual({ x: 19, y: 19 })

    const move = chooseBotMove(state, 'orta')
    expect(move).not.toBeNull()
    if (move) {
      const check = validatePlacement(state, 'p1', move.pieceId, move.cells, move.ox, move.oy)
      expect(check.ok).toBe(true)
      const next = applyMove(state, move)
      expect(next.turn).toBe('p2')
    }
  })

  it('rejects a shape that does not belong to the named piece', () => {
    const state = createInitialState(14)
    const anchor = getStartAnchor(14, 'p1')
    // 5-cell line passed off as the monomino M1
    const line5 = [0, 1, 2, 3, 4].map((x) => ({ x, y: 0 }))
    expect(validatePlacement(state, 'p1', 'M1', line5, anchor.x, anchor.y).ok).toBe(false)
    expect(validatePlacement(state, 'p1', 'M1', [{ x: 0, y: 0 }], anchor.x, anchor.y).ok).toBe(true)
  })
})
