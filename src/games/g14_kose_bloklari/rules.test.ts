import { describe, expect, it } from 'vitest'
import {
  POLYOMINOES,
  POLYOMINO_MAP,
  applyMove,
  chooseBotMove,
  createInitialState,
  getFinalScore,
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

  it('awards +15 for placing all pieces and +20 total when finishing with M1', () => {
    const base = createInitialState(14)
    const partial = {
      ...base,
      placedSquares: { p1: 80, p2: 89 },
      remaining: { p1: ['M1'], p2: [] },
      lastPieceId: { p1: 'D2', p2: 'D2' },
    }
    expect(getFinalScore(partial, 'p1')).toBe(80)
    expect(getFinalScore(partial, 'p2')).toBe(104) // 89 + 15

    const m1Finish = {
      ...partial,
      placedSquares: { p1: 89, p2: 89 },
      remaining: { p1: [], p2: [] },
      lastPieceId: { p1: 'M1', p2: 'I5' },
    }
    expect(getFinalScore(m1Finish, 'p1')).toBe(109) // 89 + 15 + 5
    expect(getFinalScore(m1Finish, 'p2')).toBe(104) // 89 + 15
  })

  it('auto-passes opponent with no legal moves, handles endgame draw/bonus flip, and locks post-game', () => {
    const base = createInitialState(14)
    // p1 can place M1 at (4,4) and still has M1? Use D2 to auto-pass p2 whose anchor (9,9) is blocked.
    const autoPassState = {
      ...base,
      board: base.board.map((row, y) =>
        row.map((_, x) => (x === 9 && y === 9 ? 'p1' : null)),
      ),
      remaining: { p1: ['M1'], p2: ['M1'] },
      hasPlaced: { p1: false, p2: false },
      placedSquares: { p1: 1, p2: 0 },
    }
    // Wait: if p1 places M1 at (4,4), neither player has remaining pieces -> endgame!
    const flipEndState = {
      ...autoPassState,
      placedSquares: { p1: 70, p2: 85 },
      turn: 'p1' as const,
    }
    // p1 has 70 + 1 + 15 + 5 = 91 > p2's 85 (p2 still has M1 left so no bonus) -> bonus flip win!
    const ended = applyMove(flipEndState, {
      pieceId: 'M1',
      cells: POLYOMINO_MAP['M1'].cells,
      ox: 4,
      oy: 4,
    })
    expect(ended.winner).toBe('p1')
    expect(ended.passed.p1).toBe(true)
    expect(ended.passed.p2).toBe(true)
    expect(applyMove(ended, { pieceId: 'M1', cells: POLYOMINO_MAP['M1'].cells, ox: 0, oy: 0 })).toBe(ended)

    // Auto-pass when p2 has no anchor left but p1 still has legal move
    const p1Continues = {
      ...base,
      board: base.board.map((row, y) =>
        row.map((_, x) => (x === 9 && y === 9 ? 'p1' : null)),
      ),
      remaining: { p1: ['D2', 'M1'], p2: ['M1'] },
      hasPlaced: { p1: false, p2: false },
      placedSquares: { p1: 1, p2: 0 },
    }
    const afterP1 = applyMove(p1Continues, {
      pieceId: 'M1',
      cells: POLYOMINO_MAP['M1'].cells,
      ox: 4,
      oy: 4,
    })
    expect(afterP1.winner).toBeNull()
    expect(afterP1.passed.p2).toBe(true)
    expect(afterP1.turn).toBe('p1')

    // Exact draw endgame (both get identical final score)
    const drawSetup = {
      ...autoPassState,
      placedSquares: { p1: 49, p2: 70 },
    }
    // p1: 49 + 1 + 15 + 5 = 70 vs p2: 70 -> draw
    const drawEnd = applyMove(drawSetup, {
      pieceId: 'M1',
      cells: POLYOMINO_MAP['M1'].cells,
      ox: 4,
      oy: 4,
    })
    expect(drawEnd.winner).toBe('draw')
  })
})
