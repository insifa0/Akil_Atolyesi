import { describe, expect, it } from 'vitest'
import {
  CARD_DECK,
  TEMPLES,
  applyMove,
  chooseBotMove,
  createInitialState,
  getCardOffsetsForPlayer,
  getLegalMoves,
  getLegalMovesForCard,
} from './rules'
import type { OnitamaState } from './rules'

describe('g23_bes_kart (Beş Kart Düellosu / Onitama)', () => {
  it('has 12 unique movement cards and deals 5 distinct cards (2 P1, 2 P2, 1 Center)', () => {
    expect(CARD_DECK.length).toBe(12)
    const state = createInitialState({ seed: 42 })
    const all5 = [...state.hands[1], ...state.hands[2], state.centerCard]
    expect(new Set(all5).size).toBe(5)
    expect(state.board[4][2]).toEqual({ owner: 1, role: 'master' })
    expect(state.board[0][2]).toEqual({ owner: 2, role: 'master' })
  })

  it('rotates card offsets by 180 degrees for Player 2', () => {
    const p1Offsets = getCardOffsetsForPlayer('kaplan', 1)
    const p2Offsets = getCardOffsetsForPlayer('kaplan', 2)
    expect(p1Offsets).toEqual([
      { dr: -2, dc: 0 },
      { dr: 1, dc: 0 },
    ])
    expect(p2Offsets).toEqual([
      { dr: 2, dc: 0 },
      { dr: -1, dc: 0 },
    ])
  })

  it('swaps played card with center card after move', () => {
    const state = createInitialState({
      fixedCards: ['kaplan', 'yengec', 'ejderha', 'fil', 'maymun'],
    })
    const moves = getLegalMovesForCard(state, 'kaplan', 1)
    const masterJump = moves.find((m) => m.from.r === 4 && m.from.c === 2 && m.to.r === 2 && m.to.c === 2)
    expect(masterJump).toBeDefined()

    const next = applyMove(state, masterJump!)
    expect(next.centerCard).toBe('kaplan')
    expect(next.hands[1]).toEqual(['maymun', 'yengec'])
    expect(next.turn).toBe(2)
  })

  it('wins by capturing opponent Master (Way of the Stone)', () => {
    const base = createInitialState({
      fixedCards: ['kaplan', 'yengec', 'ejderha', 'fil', 'maymun'],
    })
    const board = base.board.map((r) => r.map(() => null as (typeof base.board)[number][number]))
    board[2][2] = { owner: 1, role: 'student' }
    board[0][2] = { owner: 2, role: 'master' }
    board[4][2] = { owner: 1, role: 'master' }

    const state: OnitamaState = { ...base, board, turn: 1 }
    const won = applyMove(state, {
      type: 'move',
      cardId: 'kaplan',
      from: { r: 2, c: 2 },
      to: { r: 0, c: 2 },
    })
    expect(won.winner).toBe(1)
    expect(won.winReason).toBe('stone')
  })

  it('wins by moving Master onto opponent Temple (Way of the Stream)', () => {
    const base = createInitialState({
      fixedCards: ['kaplan', 'yengec', 'ejderha', 'fil', 'maymun'],
    })
    const board = base.board.map((r) => r.map(() => null as (typeof base.board)[number][number]))
    board[2][2] = { owner: 1, role: 'master' }
    board[0][0] = { owner: 2, role: 'master' }

    const state: OnitamaState = { ...base, board, turn: 1 }
    const won = applyMove(state, {
      type: 'move',
      cardId: 'kaplan',
      from: { r: 2, c: 2 },
      to: TEMPLES[2],
    })
    expect(won.winner).toBe(1)
    expect(won.winReason).toBe('stream')
  })

  it('alpha-beta bot selects legal move', () => {
    const state = createInitialState({ seed: 101 })
    const move = chooseBotMove(state, 'orta')
    expect(move).not.toBeNull()
    if (move) {
      const next = applyMove(state, move)
      expect(next.turn).toBe(2)
    }
  })

  it('rejects a pass while a real move is available', () => {
    const s = createInitialState()
    expect(getLegalMoves(s).some((m) => m.type !== 'pass')).toBe(true)
    const passed = applyMove(s, { type: 'pass', cardId: s.hands[s.turn][0] })
    expect(passed).toBe(s)
  })
})
