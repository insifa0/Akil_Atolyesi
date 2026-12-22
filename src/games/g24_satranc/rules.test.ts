import { describe, expect, it } from 'vitest'
import {
  algebraicToSq,
  applyMove,
  chooseBotMove,
  createInitialState,
  getLegalMoves,
  perft,
  stateFromFen,
} from './rules'

describe('g24_satranc (Satranç — Full FIDE Rules)', () => {
  it('matches exact Perft(1)=20, Perft(2)=400, Perft(3)=8902 from initial position', () => {
    const init = createInitialState()
    expect(perft(init, 1)).toBe(20)
    expect(perft(init, 2)).toBe(400)
    expect(perft(init, 3)).toBe(8902)
  })

  it('matches exact Kiwipete Perft(1)=48 and Perft(2)=2039', () => {
    const kiwipete = stateFromFen(
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    )
    expect(perft(kiwipete, 1)).toBe(48)
    expect(perft(kiwipete, 2)).toBe(2039)
  })

  it('supports short & long castling and blocks castling through attacked transit square', () => {
    // White can castle both ways when path is clear and unattacked
    const clear = stateFromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    const moves = getLegalMoves(clear)
    const castleK = moves.find((m) => m.castle === 'K')
    const castleQ = moves.find((m) => m.castle === 'Q')
    expect(castleK).toBeDefined()
    expect(castleQ).toBeDefined()

    // Execute queenside castle and verify king on c1 & rook on d1
    const afterQ = applyMove(clear, castleQ!)
    expect(afterQ.board[algebraicToSq('c1')]).toEqual({ color: 'w', type: 'k' })
    expect(afterQ.board[algebraicToSq('d1')]).toEqual({ color: 'w', type: 'r' })

    // Black rook on f8 attacks f1 (kingside transit square) -> short castling MUST be forbidden!
    const attackedF1 = stateFromFen('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1')
    const movesBlocked = getLegalMoves(attackedF1)
    expect(movesBlocked.find((m) => m.castle === 'K')).toBeUndefined()
    expect(movesBlocked.find((m) => m.castle === 'Q')).toBeDefined()
  })

  it('supports en passant AND forbids horizontal discovered-check en passant', () => {
    // Legal en passant: white pawn on e5 captures black pawn that just moved d7-d5
    const epReady = stateFromFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')
    const epMove = getLegalMoves(epReady).find((m) => m.isEnPassant)
    expect(epMove).toBeDefined()
    expect(epMove?.to).toBe(algebraicToSq('d6'))

    const afterEp = applyMove(epReady, epMove!)
    expect(afterEp.board[algebraicToSq('d6')]).toEqual({ color: 'w', type: 'p' })
    expect(afterEp.board[algebraicToSq('d5')]).toBeNull()

    // Horizontal discovered-check pin: White King on a5, White Pawn on e5, Black Pawn on d5, Black Rook on h5
    // Capturing en passant removes BOTH pawns from rank 5, exposing White King to Black Rook on h5 -> ILLEGAL!
    const epPinned = stateFromFen('4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1')
    const illegalEp = getLegalMoves(epPinned).find((m) => m.isEnPassant)
    expect(illegalEp).toBeUndefined()
  })

  it('generates all 4 promotion choices and executes promotion', () => {
    const promoState = stateFromFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1')
    const promoMoves = getLegalMoves(promoState).filter(
      (m) => m.from === algebraicToSq('a7') && m.to === algebraicToSq('a8'),
    )
    expect(promoMoves.map((m) => m.promotion).sort()).toEqual(['b', 'n', 'q', 'r'])

    const promoted = applyMove(promoState, promoMoves.find((m) => m.promotion === 'q')!)
    expect(promoted.board[algebraicToSq('a8')]).toEqual({ color: 'w', type: 'q' })
  })

  it('detects checkmate, stalemate, insufficient material, and 50-move draw', () => {
    // Fool's mate
    let s = createInitialState()
    s = applyMove(s, { from: algebraicToSq('f2'), to: algebraicToSq('f3') })
    s = applyMove(s, { from: algebraicToSq('e7'), to: algebraicToSq('e5') })
    s = applyMove(s, { from: algebraicToSq('g2'), to: algebraicToSq('g4') })
    s = applyMove(s, { from: algebraicToSq('d8'), to: algebraicToSq('h4') })
    expect(s.status).toBe('checkmate')
    expect(s.winner).toBe('b')

    // Stalemate
    const stale = stateFromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(stale.status).toBe('stalemate')
    expect(stale.winner).toBe('draw')

    // Insufficient material (K+B vs K)
    const insuf = stateFromFen('4k3/8/8/8/8/8/4B3/4K3 w - - 0 1')
    expect(insuf.status).toBe('draw_insufficient')
    expect(insuf.winner).toBe('draw')

    // 50-move draw (halfMoveClock = 100)
    const fifty = stateFromFen('4k3/8/8/8/8/8/4R3/4K3 w - - 100 60')
    expect(fifty.status).toBe('draw_fifty')
    expect(fifty.winner).toBe('draw')
  })

  it('PST Alpha-Beta bot chooses a legal move and finds mate in 1', () => {
    const mateIn1 = stateFromFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1')
    const best = chooseBotMove(mateIn1, 'orta')
    expect(best).not.toBeNull()
    if (best) {
      const next = applyMove(mateIn1, best)
      expect(next.status).toBe('checkmate')
      expect(next.winner).toBe('w')
    }
  })

  it('detects threefold repetition draw', () => {
    let s = stateFromFen('4k3/8/8/8/8/8/8/R3K2R w - - 0 1')
    const wOut = { from: algebraicToSq('h1'), to: algebraicToSq('g1') }
    const bOut = { from: algebraicToSq('e8'), to: algebraicToSq('d8') }
    const wBack = { from: algebraicToSq('g1'), to: algebraicToSq('h1') }
    const bBack = { from: algebraicToSq('d8'), to: algebraicToSq('e8') }

    // 1st return (count = 2)
    s = applyMove(s, wOut)
    s = applyMove(s, bOut)
    s = applyMove(s, wBack)
    s = applyMove(s, bBack)
    expect(s.winner).toBeNull()

    // 2nd return (count = 3 -> draw)
    s = applyMove(s, wOut)
    s = applyMove(s, bOut)
    s = applyMove(s, wBack)
    s = applyMove(s, bBack)
    expect(s.status).toBe('draw_repetition')
    expect(s.winner).toBe('draw')
  })

  it('zor bot evaluates check evasions accurately in quiescence search', () => {
    // Back-rank mate in 1 via Qxe8#
    const mateState = stateFromFen('4r1k1/5ppp/8/8/8/8/4QPPP/6K1 w - - 0 1')
    const mateMove = chooseBotMove(mateState, 'zor')
    expect(mateMove).not.toBeNull()
    if (mateMove) {
      const next = applyMove(mateState, mateMove)
      expect(next.status).toBe('checkmate')
      expect(next.winner).toBe('w')
    }

    // White king is in check from Black rook on e8; bot must respond with a legal move escaping check
    const inCheck = stateFromFen('4r1k1/5ppp/8/8/8/8/3Q1PPP/4K3 w - - 0 1')
    const saveMove = chooseBotMove(inCheck, 'zor')
    expect(saveMove).not.toBeNull()
    if (saveMove) {
      const next = applyMove(inCheck, saveMove)
      expect(next.winner).not.toBe('b')
      expect(next.board[algebraicToSq('e2')]?.type === 'q' || next.board[algebraicToSq('e8')]?.type === 'q' || next.board[algebraicToSq('d1')]?.type === 'k' || next.board[algebraicToSq('f1')]?.type === 'k').toBe(true)
    }
  })
})
