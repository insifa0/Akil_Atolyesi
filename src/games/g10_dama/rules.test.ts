import { describe, expect, it } from 'vitest'
import {
  applyMove,
  chooseBotMove,
  countPieces,
  createInitialState,
  getLegalMoves,
} from './rules'
import type { DamaBoard, DamaState } from './rules'

function emptyBoard(): DamaBoard {
  return Array.from({ length: 8 }, () => Array(8).fill(null))
}

describe('g10_dama (Dama — Türk Daması & Klasik Çapraz Dama)', () => {
  it('initializes 16 pieces each for Turkish Dama and 12 pieces each for Diagonal Dama', () => {
    const turk = createInitialState('turk')
    expect(countPieces(turk.board, 1).total).toBe(16)
    expect(countPieces(turk.board, 2).total).toBe(16)

    const capraz = createInitialState('capraz')
    expect(countPieces(capraz.board, 1).total).toBe(12)
    expect(countPieces(capraz.board, 2).total).toBe(12)
  })

  it('enforces maximum-capture mandatory chain in Turkish Dama', () => {
    const board = emptyBoard()
    // P1 piece A at (6,1) can capture 1 enemy at (5,1) -> lands (4,1)
    board[6][1] = { owner: 1, king: false }
    board[5][1] = { owner: 2, king: false }

    // P1 piece B at (6,5) can capture 2 enemies: (5,5) -> (4,5) -> right over (4,6) -> (4,7)
    board[6][5] = { owner: 1, king: false }
    board[5][5] = { owner: 2, king: false }
    board[4][6] = { owner: 2, king: false }

    const state: DamaState = {
      ...createInitialState('turk'),
      board,
      turn: 1,
    }
    const moves = getLegalMoves(state)
    expect(moves.length).toBe(1)
    expect(moves[0].from).toEqual({ r: 6, c: 5 })
    expect(moves[0].captured.length).toBe(2)
    expect(moves[0].path).toEqual([
      { r: 4, c: 5 },
      { r: 4, c: 7 },
    ])
  })

  it('supports Turkish Dama flying king orthogonal captures without 180-degree reversal', () => {
    const board = emptyBoard()
    board[7][0] = { owner: 1, king: true }
    board[4][0] = { owner: 2, king: false }
    board[1][3] = { owner: 2, king: false }

    const state: DamaState = {
      ...createInitialState('turk'),
      board,
      turn: 1,
    }
    const moves = getLegalMoves(state)
    // King flies up over (4,0), lands on (1,0), turns right over (1,3), lands on (1,4..7) -> 2 captures!
    expect(moves.length).toBe(4)
    for (const m of moves) {
      expect(m.captured.length).toBe(2)
      expect(m.path[0]).toEqual({ r: 1, c: 0 })
    }
  })

  it('enforces diagonal multi-capture and promotion in Classic Diagonal Dama', () => {
    const board = emptyBoard()
    board[4][1] = { owner: 1, king: false }
    board[3][2] = { owner: 2, king: false }
    board[1][4] = { owner: 2, king: false }

    const state: DamaState = {
      ...createInitialState('capraz'),
      board,
      turn: 1,
    }
    const moves = getLegalMoves(state)
    expect(moves.length).toBe(1)
    expect(moves[0].captured.length).toBe(2)
    expect(moves[0].path).toEqual([
      { r: 2, c: 3 },
      { r: 0, c: 5 },
    ])
    expect(moves[0].promotes).toBe(true)

    const next = applyMove(state, moves[0])
    expect(next.board[0][5]?.king).toBe(true)
    expect(next.winner).toBe(1)
  })

  it('alpha-beta bot returns legal moves for both variants', () => {
    for (const variant of ['turk', 'capraz'] as const) {
      const s = createInitialState(variant)
      const move = chooseBotMove(s, 'orta')
      expect(move).not.toBeNull()
      if (move) {
        const next = applyMove(s, move)
        expect(next.turn).toBe(2)
      }
    }
  })

  it('rejects illegal moves (teleport, fake capture) and leaves state unchanged', () => {
    const s = createInitialState('turk')
    const legal = getLegalMoves(s)
    expect(legal.length).toBeGreaterThan(0)
    const from = legal[0].from
    // Teleport across the board
    const teleport = applyMove(s, { from, path: [{ r: 0, c: 0 }], captured: [], promotes: false })
    expect(teleport).toBe(s)
    // Legal path but caller claims to capture an opponent piece and promote
    const fake = applyMove(s, { ...legal[0], captured: [{ r: 1, c: 0 }], promotes: true })
    expect(fake).not.toBe(s)
    expect(countPieces(fake.board, 2)).toEqual(countPieces(s.board, 2))
    const dest = legal[0].path[legal[0].path.length - 1]
    expect(fake.board[dest.r][dest.c]?.king).toBe(false)
  })

  it('awards a win instead of a draw when opponent is immobilized on the 60th quiet move', () => {
    const board = emptyBoard()
    // P1 man at (1,1) slides sideways to (1,0), trapping P2 man at (0,0) with no moves or jumps
    board[0][0] = { owner: 2, king: false }
    board[0][1] = { owner: 1, king: false }
    board[0][2] = { owner: 1, king: false }
    board[2][0] = { owner: 1, king: false }
    board[1][1] = { owner: 1, king: false }
    const state: DamaState = {
      ...createInitialState('turk'),
      board,
      turn: 1,
      noCaptureMoves: 59,
    }
    const move = getLegalMoves(state).find((m) => m.from.r === 1 && m.from.c === 1 && m.path[0].r === 1 && m.path[0].c === 0)
    expect(move).toBeDefined()
    const next = applyMove(state, move!)
    expect(next.noCaptureMoves).toBe(60)
    expect(next.winner).toBe(1)
  })
})
